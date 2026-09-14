import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSession } from '@/context/SessionContext';
import { EMOTION_EMOJI, EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import { formatDuration } from '@/utils/time';
import type { EmotionLabel } from '@/models/types';

const ORDER: Array<{ key: EmotionLabel; color: string }> = [
  { key: 'happy', color: 'var(--emotion-happy)' },
  { key: 'neutral', color: 'var(--emotion-neutral)' },
];

// distribuição do tempo por emoção
// diretos de percentual

export function DistributionChart() {
  const { stats } = useSession();
  const total = stats.totalMs;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Distribuição das emoções:</CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Sem dados analisados ainda.
          </p>
        ) : (
          <div className="flex h-[240px] flex-col justify-center gap-5">
            {ORDER.map(({ key, color }) => {
              const ms = stats.emotionMs[key];
              const pct = (ms / total) * 100;
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span>
                      {EMOTION_EMOJI[key]} {EMOTION_LABELS_PT[key]}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatDuration(ms)} ·{' '}
                      <strong className="text-foreground">{pct.toFixed(1)}%</strong>
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-[4px] bg-secondary">
                    <div
                      className="h-full rounded-r-[4px] transition-[width] duration-500"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
