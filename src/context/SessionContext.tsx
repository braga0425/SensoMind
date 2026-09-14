import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnalysisPipeline } from '@/services/analysisPipeline';
import { eventBus } from '@/services/eventBus';
import { exportCsv, exportJson, exportVideo } from '@/services/exportService';
import { StorageService } from '@/services/storageService';
import type { SessionStats, TimelineEvent } from '@/models/types';

// limite de eventos mantidos em memória para a linha do tempo
const MAX_TIMELINE_EVENTS = 500;

const EMPTY_STATS: SessionStats = {
  totalMs: 0,
  emotionMs: { happy: 0, neutral: 0 },
  dominant: null,
  series: [],
};

interface SessionContextValue {
  pipeline: AnalysisPipeline;
  events: TimelineEvent[];
  stats: SessionStats;
  sessionStartedAt: number;
  // incrementado a cada reinício de sessão, para forçar o gravador de vídeo a recomeçar do zero
  recordingGeneration: number;
  restartSession: () => Promise<void>;
  downloadCsv: () => Promise<void>;
  downloadJson: () => Promise<void>;
  downloadVideo: () => Promise<void>;
  addVideoChunk: (blob: Blob, segment: number) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [instances] = useState(() => {
    const storage = new StorageService();
    return { storage, pipeline: new AnalysisPipeline(storage) };
  });
  const { storage, pipeline } = instances;

  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [stats, setStats] = useState<SessionStats>(EMPTY_STATS);
  const [sessionStartedAt, setSessionStartedAt] = useState(() => Date.now());
  const [recordingGeneration, setRecordingGeneration] = useState(0);
  const initRef = useRef(false);

  // inicializa o banco e restaura o histórico persistido
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    void (async () => {
      await storage.init();
      const [samples, storedEvents] = await Promise.all([
        storage.getAllSamples(),
        storage.getAllEvents(),
      ]);
      pipeline.seedHistory(samples);
      setEvents(storedEvents.slice(-MAX_TIMELINE_EVENTS));
      setStats(pipeline.getStats());
      await storage.startSession();
    })();
  }, [storage, pipeline]);

  // novos eventos da linha do tempo
  useEffect(
    () =>
      eventBus.on('timeline:event', (event) => {
        setEvents((prev) => [...prev, event].slice(-MAX_TIMELINE_EVENTS));
      }),
    [],
  );

  // estatísticas recalculadas a 1 Hz (fora do fluxo por-frame)
  useEffect(() => {
    const interval = setInterval(() => setStats(pipeline.getStats()), 1000);
    return () => clearInterval(interval);
  }, [pipeline]);

  // limpa todo o histórico (amostras, eventos e vídeo) e inicia uma nova sessão do zero
  const restartSession = useCallback(async () => {
    await storage.clearAll();
    pipeline.clearHistory();
    setEvents([]);
    setStats(EMPTY_STATS);
    setSessionStartedAt(Date.now());
    // força o gravador de vídeo a reiniciar: um WebM só é válido a partir do chunk
    // inicial (cabeçalho), que acabou de ser descartado junto com o resto do histórico
    setRecordingGeneration((g) => g + 1);
  }, [storage, pipeline]);

  const downloadCsv = useCallback(async () => {
    const storedEvents = await storage.getAllEvents();
    exportCsv(pipeline.getSamples(), storedEvents);
  }, [storage, pipeline]);

  const downloadJson = useCallback(async () => {
    const storedEvents = await storage.getAllEvents();
    exportJson(pipeline.getSamples(), storedEvents, pipeline.getStats());
  }, [storage, pipeline]);

  const downloadVideo = useCallback(async () => {
    const segments = await storage.getVideoSegments();
    await exportVideo(segments);
  }, [storage]);

  const addVideoChunk = useCallback(
    (blob: Blob, segment: number) => {
      storage.addVideoChunk(blob, segment);
    },
    [storage],
  );

  return (
    <SessionContext.Provider
      value={{
        pipeline,
        events,
        stats,
        sessionStartedAt,
        recordingGeneration,
        restartSession,
        downloadCsv,
        downloadJson,
        downloadVideo,
        addVideoChunk,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession deve ser usado dentro de SessionProvider');
  return ctx;
}
