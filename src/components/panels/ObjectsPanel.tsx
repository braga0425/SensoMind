import { Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalysisUpdate } from '@/hooks/useAnalysisUpdate';
import { objectEmoji } from '@/models/cocoLabels';
import type { ObjectKind } from '@/models/types';

const KIND_LABELS: Record<ObjectKind, string> = {
  food: 'alimento',
  drink: 'bebida',
  utensil: 'talher',
  other: 'outro',
};

const KIND_PRIORITY: Record<ObjectKind, number> = { food: 0, drink: 0, utensil: 1, other: 2 };

// painel com os objetos detectados no quadro (alimentos e bebidas primeiro)
export function ObjectsPanel() {
  const update = useAnalysisUpdate(300);
  const objects = [...(update?.frame.objects ?? [])].sort(
    (a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || b.score - a.score,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Package className="size-4 text-primary" />
          Objetos detectados estimados:
        </CardTitle>
      </CardHeader>
      <CardContent>
        {objects.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Nenhum alimento ou bebida detectado.
          </p>
        ) : (
          <ul className="space-y-2">
            {objects.map((obj, i) => (
              <li key={`${obj.label}-${i}`} className="flex items-center gap-3 text-sm">
                <span className="text-xl">{objectEmoji(obj.label, obj.kind)}</span>
                <span className="flex-1 font-medium capitalize">{obj.labelPt}</span>
                <Badge variant={obj.kind === 'other' ? 'outline' : 'secondary'}>
                  {KIND_LABELS[obj.kind]}
                </Badge>
                <span className="w-10 text-right tabular-nums text-muted-foreground">
                  {(obj.score * 100).toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
