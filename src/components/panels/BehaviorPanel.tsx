import { Activity } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalysisUpdate } from '@/hooks/useAnalysisUpdate';
import { BEHAVIOR_LABELS_PT } from '@/services/behaviorEngine';
import { objectEmoji } from '@/models/cocoLabels';
import { formatDuration } from '@/utils/time';

// painel com o evento de comportamento atual e a correlação com a emoção
export function BehaviorPanel() {
  const update = useAnalysisUpdate(200);
  const behavior = update?.behavior;
  const contextText = update?.contextText;
  const active = behavior && behavior.state !== 'idle';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="size-4 text-primary" />
          Comportamento estimado:
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">
              {behavior?.state === 'eating'
                ? behavior.activeObject
                  ? objectEmoji(behavior.activeObject.label, behavior.activeObject.kind)
                  : '🍽️'
                : behavior?.state === 'drinking'
                  ? '🥤'
                  : behavior?.state === 'hand-near-mouth'
                    ? '🤚'
                    : '💤'}
            </span>
            <div>
              <p className="font-medium">
                {behavior ? BEHAVIOR_LABELS_PT[behavior.state] : 'Aguardando análise…'}
                {behavior?.activeObject ? ` — ${behavior.activeObject.labelPt}` : ''}
              </p>
              {active && (
                <p className="text-xs text-muted-foreground">
                  há {formatDuration(behavior.stateSinceMs)}
                </p>
              )}
            </div>
          </div>
          {behavior?.handNearMouth && <Badge variant="secondary">mão próxima à boca</Badge>}
        </div>

        {contextText && (
          <p className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
            {contextText}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
