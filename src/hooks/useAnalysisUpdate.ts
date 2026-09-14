import { useEffect, useState } from 'react';
import { eventBus } from '@/services/eventBus';
import type { AnalysisUpdate } from '@/models/types';

// assina as atualizações de análise (por frame) com throttle,
// mantendo os re-renders do React em uma taxa saudável
export function useAnalysisUpdate(throttleMs = 100): AnalysisUpdate | null {
  const [update, setUpdate] = useState<AnalysisUpdate | null>(null);

  useEffect(() => {
    let lastRender = 0;
    return eventBus.on('analysis:update', (u) => {
      const now = performance.now();
      if (now - lastRender >= throttleMs) {
        lastRender = now;
        setUpdate(u);
      }
    });
  }, [throttleMs]);

  return update;
}
