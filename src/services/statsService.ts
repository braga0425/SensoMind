import type { EmotionLabel, SessionStats } from '@/models/types';
import type { StoredSample } from './storageService';

// número máximo de pontos na série do gráfico temporal
const MAX_SERIES_POINTS = 150;

export function computeStats(samples: StoredSample[]): SessionStats {
  const emotionMs: Record<EmotionLabel, number> = { happy: 0, neutral: 0 };
  let totalMs = 0;
  for (const s of samples) {
    totalMs += s.dtMs;
    emotionMs[s.dominant] += s.dtMs;
  }

  let dominant: EmotionLabel | null = null;
  if (totalMs > 0) {
    dominant = (Object.entries(emotionMs) as Array<[EmotionLabel, number]>).reduce((a, b) =>
      b[1] > a[1] ? b : a,
    )[0];
  }

  // reamostra a série para manter o gráfico leve mesmo em sessões longas
  const bucketSize = Math.max(1, Math.ceil(samples.length / MAX_SERIES_POINTS));
  const series: SessionStats['series'] = [];
  for (let i = 0; i < samples.length; i += bucketSize) {
    const slice = samples.slice(i, i + bucketSize);
    let happy = 0,
      neutral = 0;
    for (const s of slice) {
      happy += s.happy;
      neutral += s.neutral;
    }
    series.push({
      t: slice[Math.floor(slice.length / 2)].t,
      happy: happy / slice.length,
      neutral: neutral / slice.length,
    });
  }

  return { totalMs, emotionMs, dominant, series };
}
