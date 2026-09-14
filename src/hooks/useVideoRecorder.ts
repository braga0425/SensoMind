import { useEffect, useRef } from 'react';

// intervalo entre pedaços entregues pelo MediaRecorder, para não acumular tudo em memória
const CHUNK_INTERVAL_MS = 5000;

const MIME_CANDIDATES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

function pickSupportedMimeType(): string | undefined {
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
}

/**
 * grava o stream da webcam em WebM enquanto ele existir, entregando pedaços periódicos
 * um WebM só é válido a partir do chunk inicial (que contém o cabeçalho); por isso, toda vez
 * que um gravador novo é criado, porque o stream mudou (câmera ligada/desligada/pausada e
 * retomada) ou porque `resetSignal` mudou (ex.: histórico limpo), ele recebe um `segmentId`
 * próprio (o instante em que começou a gravar) e o gravador anterior é descartado sem
 * flush final, para nunca misturar pedaços sem cabeçalho de uma gravação com a outra
 */
export function useVideoRecorder(
  stream: MediaStream | null,
  onChunk: (blob: Blob, segmentId: number) => void,
  resetSignal: number,
): void {
  const onChunkRef = useRef(onChunk);
  onChunkRef.current = onChunk;

  useEffect(() => {
    if (!stream) return;
    const segmentId = Date.now();
    const mimeType = pickSupportedMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) onChunkRef.current(event.data, segmentId);
    };
    recorder.start(CHUNK_INTERVAL_MS);

    return () => {
      recorder.ondataavailable = null;
      if (recorder.state !== 'inactive') recorder.stop();
    };
  }, [stream, resetSignal]);
}
