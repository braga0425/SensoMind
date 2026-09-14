import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useSession } from '@/context/SessionContext';
import { EMOTION_EMOJI, EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import { formatShortClock, formatClock } from '@/utils/time';
import type { EmotionLabel } from '@/models/types';

const SERIES: Array<{ key: EmotionLabel; color: string; dash?: string }> = [
  { key: 'happy', color: 'var(--emotion-happy)' },
  // tracejado = codificação secundária (daltonismo), exigida pela validação da paleta
  { key: 'neutral', color: 'var(--emotion-neutral)', dash: '6 4' },
];

interface TooltipPayload {
  dataKey?: string | number;
  value?: number | string;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-popover-foreground">{formatClock(label ?? 0)}</p>
      {payload.map((entry) => (
        <p key={String(entry.dataKey)} className="flex items-center gap-2 text-muted-foreground">
          <span
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          {EMOTION_LABELS_PT[entry.dataKey as EmotionLabel]}: {Number(entry.value ?? 0).toFixed(0)}%
        </p>
      ))}
    </div>
  );
}

// gráfico temporal das probabilidades de cada emoção (uma escala, 0–100%)
export function EmotionTimelineChart() {
  const { stats } = useSession();
  const data = stats.series.map((p) => ({
    t: p.t,
    happy: p.happy * 100,
    neutral: p.neutral * 100,
  }));
  const latest = data.at(-1);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Emoções ao longo do tempo:</CardTitle>
        {/* legenda com valores ao vivo */}
        <div className="flex gap-4 text-xs text-muted-foreground">
          {SERIES.map(({ key, color }) => (
            <span key={key} className="flex items-center gap-1.5">
              <span
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              {EMOTION_EMOJI[key]} {EMOTION_LABELS_PT[key]}
              {latest && (
                <strong className="tabular-nums text-foreground">{latest[key].toFixed(0)}%</strong>
              )}
            </span>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {data.length < 2 ? (
          <p className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
            Aguardando dados suficientes para o gráfico…
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="t"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(t: number) => formatShortClock(t)}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                axisLine={{ stroke: 'var(--border)' }}
                tickLine={false}
                minTickGap={48}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '4 4' }}
              />
              {SERIES.map(({ key, color, dash }) => (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={dash}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
