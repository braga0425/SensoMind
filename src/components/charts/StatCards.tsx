import { Card, CardContent } from '@/components/ui/card';
import { useSession } from '@/context/SessionContext';
import { EMOTION_EMOJI, EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import { formatDuration } from '@/utils/time';
import type { EmotionLabel } from '@/models/types';

const EMOTION_TILES: Array<{ key: EmotionLabel; color: string }> = [
  { key: 'happy', color: 'var(--emotion-happy)' },
  { key: 'neutral', color: 'var(--emotion-neutral)' },
];

function StatTile({
  label,
  value,
  hint,
  dotColor,
}: {
  label: string;
  value: string;
  hint?: string;
  dotColor?: string;
}) {
  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {dotColor && (
            <span className="size-2 rounded-full" style={{ backgroundColor: dotColor }} />
          )}
          {label}
        </p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

// indicadores da sessão: tempo total, tempo por emoção e emoção predominante
export function StatCards() {
  const { stats } = useSession();
  const total = stats.totalMs;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <StatTile label="Tempo analisado" value={formatDuration(total)} />
      {EMOTION_TILES.map(({ key, color }) => (
        <StatTile
          key={key}
          label={EMOTION_LABELS_PT[key]}
          value={formatDuration(stats.emotionMs[key])}
          hint={
            total > 0 ? `${((stats.emotionMs[key] / total) * 100).toFixed(1)}% do tempo` : undefined
          }
          dotColor={color}
        />
      ))}
      <StatTile
        label="Predominante"
        value={
          stats.dominant
            ? `${EMOTION_EMOJI[stats.dominant]} ${EMOTION_LABELS_PT[stats.dominant]}`
            : '—'
        }
      />
    </div>
  );
}
