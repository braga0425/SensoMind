import { ScanFace } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalysisUpdate } from '@/hooks/useAnalysisUpdate';
import { EMOTION_EMOJI, EMOTION_LABELS_PT } from '@/models/emotionClassifier';
import type { EmotionLabel } from '@/models/types';

const EMOTION_ORDER: EmotionLabel[] = ['happy', 'neutral'];

const EMOTION_BAR_COLOR: Record<EmotionLabel, string> = {
  happy: 'var(--emotion-happy)',
  neutral: 'var(--emotion-neutral)',
};

// painel com a expressão facial estimada, probabilidades e pose da cabeça
export function EmotionPanel() {
  const update = useAnalysisUpdate(120);
  const emotion = update?.emotion ?? null;
  const face = update?.frame.face ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ScanFace className="size-4 text-primary" />
          Expressão facial estimada:
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!emotion || !face ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhum rosto detectado no momento.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <span className="text-5xl leading-none">{EMOTION_EMOJI[emotion.dominant]}</span>
              <div>
                <p className="text-2xl font-semibold">{EMOTION_LABELS_PT[emotion.dominant]}</p>
                <p className="text-sm text-muted-foreground">
                  {(emotion.confidence * 100).toFixed(0)}% de confiança
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {EMOTION_ORDER.map((label) => {
                const value = emotion.scores[label] * 100;
                return (
                  <div key={label} className="flex items-center gap-3 text-sm">
                    <span className="w-20 shrink-0">
                      {EMOTION_EMOJI[label]} {EMOTION_LABELS_PT[label]}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{ width: `${value}%`, backgroundColor: EMOTION_BAR_COLOR[label] }}
                      />
                    </div>
                    <span className="w-10 shrink-0 text-right tabular-nums text-muted-foreground">
                      {value.toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>

            {face.headPose && (
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                <span>
                  Cabeça: {face.headPose.yaw.toFixed(0)}° / {face.headPose.pitch.toFixed(0)}° /{' '}
                  {face.headPose.roll.toFixed(0)}°
                </span>
                <span className="text-right">Olhar: {face.gaze}</span>
              </div>
            )}
          </>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Estimativa baseada apenas na expressão facial, não representa o estado emocional real da
          pessoa.
        </p>
      </CardContent>
    </Card>
  );
}
