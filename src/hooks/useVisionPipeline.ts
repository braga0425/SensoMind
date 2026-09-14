import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { VisionClient, type VisionDelegate } from '@/services/visionClient';
import type { AnalysisPipeline } from '@/services/analysisPipeline';

export type PipelineStatus = 'loading' | 'ready' | 'error';

/**
 * conecta o vídeo da webcam ao worker de visão: carrega os modelos,
 * envia frames em um loop de requestAnimationFrame (com backpressure)
 * e repassa os resultados ao pipeline de análise
 */
export function useVisionPipeline(
  videoRef: RefObject<HTMLVideoElement | null>,
  pipeline: AnalysisPipeline,
) {
  const [status, setStatus] = useState<PipelineStatus>('loading');
  const [delegate, setDelegate] = useState<VisionDelegate | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const client = new VisionClient();
    let rafId = 0;
    let disposed = false;

    client.onResult((result) => pipeline.handleFrame(result));
    client.onError((message) => console.warn('[vision]', message));

    client
      .init()
      .then((usedDelegate) => {
        if (disposed) return;
        setDelegate(usedDelegate);
        setStatus('ready');
        const loop = () => {
          const video = videoRef.current;
          // sem stream ativo (sessão encerrada): não processa o último frame parado
          if (video?.srcObject) void client.process(video, performance.now());
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      })
      .catch((err: Error) => {
        if (disposed) return;
        setStatus('error');
        setError(err.message);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      client.dispose();
    };
  }, [videoRef, pipeline]);

  return { status, delegate, error };
}
