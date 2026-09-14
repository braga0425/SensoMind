import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { uid } from '@/utils/id';
import type { BehaviorState, EmotionLabel, TimelineEvent } from '@/models/types';

export interface StoredSample {
  sessionId: string;
  // timestamp de relógio (Date.now)
  t: number;
  // duração coberta pela amostra (ms)
  dtMs: number;
  happy: number;
  neutral: number;
  dominant: EmotionLabel;
  behavior: BehaviorState;
}

export interface StoredEvent extends TimelineEvent {
  sessionId: string;
}

export interface StoredVideoChunk {
  sessionId: string;
  t: number;
  // instante em que o gravador que produziu este pedaço começou (chunks do mesmo
  // segmento formam, juntos, um único WebM válido; segmentos não podem ser concatenados)
  segment: number;
  blob: Blob;
}

export interface VideoSegment {
  segment: number;
  chunks: Blob[];
}

interface SensoMindDB extends DBSchema {
  sessions: {
    key: string;
    value: { id: string; startedAt: number };
  };
  samples: {
    key: number;
    value: StoredSample;
    indexes: { 'by-t': number };
  };
  events: {
    key: number;
    value: StoredEvent;
    indexes: { 'by-t': number };
  };
  videoChunks: {
    key: number;
    value: StoredVideoChunk;
  };
}

/**
 * persistência local em IndexedDB: amostras numéricas de emoção/comportamento,
 * eventos da linha do tempo e o vídeo gravado continuamente da sessão
 * tudo fica no navegador do usuário — nada é enviado a servidores
 */
export class StorageService {
  private db: IDBPDatabase<SensoMindDB> | null = null;
  sessionId = '';

  async init(): Promise<void> {
    this.db = await openDB<SensoMindDB>('sensomind', 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('sessions', { keyPath: 'id' });
          const samples = db.createObjectStore('samples', { autoIncrement: true });
          samples.createIndex('by-t', 't');
          const events = db.createObjectStore('events', { autoIncrement: true });
          events.createIndex('by-t', 'timestamp');
        }
        if (oldVersion < 2) {
          db.createObjectStore('videoChunks', { autoIncrement: true });
        }
      },
    });
  }

  async startSession(): Promise<string> {
    this.sessionId = uid();
    await this.db?.put('sessions', { id: this.sessionId, startedAt: Date.now() });
    return this.sessionId;
  }

  addSample(sample: StoredSample): void {
    void this.db?.add('samples', sample);
  }

  addEvent(event: TimelineEvent): void {
    void this.db?.add('events', { ...event, sessionId: this.sessionId });
  }

  addVideoChunk(blob: Blob, segment: number): void {
    void this.db?.add('videoChunks', { sessionId: this.sessionId, t: Date.now(), segment, blob });
  }

  async getAllSamples(): Promise<StoredSample[]> {
    if (!this.db) return [];
    return this.db.getAllFromIndex('samples', 'by-t');
  }

  async getAllEvents(): Promise<StoredEvent[]> {
    if (!this.db) return [];
    return this.db.getAllFromIndex('events', 'by-t');
  }

  // retorna os pedaços de vídeo agrupados por segmento de gravação, em ordem cronológica
  async getVideoSegments(): Promise<VideoSegment[]> {
    if (!this.db) return [];
    const rows = await this.db.getAll('videoChunks');
    const bySegment = new Map<number, Blob[]>();
    for (const row of rows) {
      // pedaços salvos antes de existir o campo `segment` não o têm; usa `t` como
      // substituto para nunca deixar a chave de agrupamento indefinida/inválida
      const segment = Number.isFinite(row.segment) ? row.segment : row.t;
      const chunks = bySegment.get(segment) ?? [];
      chunks.push(row.blob);
      bySegment.set(segment, chunks);
    }
    return [...bySegment.entries()]
      .sort(([a], [b]) => a - b)
      .map(([segment, chunks]) => ({ segment, chunks }));
  }

  // limpa todo o histórico e inicia uma nova sessão (novo id, para não misturar com o vídeo anterior)
  async clearAll(): Promise<void> {
    if (!this.db) return;
    const tx = this.db.transaction(['samples', 'events', 'sessions', 'videoChunks'], 'readwrite');
    await Promise.all([
      tx.objectStore('samples').clear(),
      tx.objectStore('events').clear(),
      tx.objectStore('sessions').clear(),
      tx.objectStore('videoChunks').clear(),
      tx.done,
    ]);
    await this.startSession();
  }
}
