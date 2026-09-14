import { History } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useSession } from '@/context/SessionContext';
import { formatClock } from '@/utils/time';
import type { TimelineEventType } from '@/models/types';

const TYPE_COLOR: Record<TimelineEventType, string> = {
  'emotion-change': 'var(--emotion-neutral)',
  'eating-start': 'var(--emotion-happy)',
  'eating-end': 'var(--muted-foreground)',
  'drinking-start': 'var(--chart-3)',
  'drinking-end': 'var(--muted-foreground)',
  context: 'var(--primary)',
  'session-start': 'var(--muted-foreground)',
};

// linha do tempo dos eventos detectados (mais recentes primeiro)
export function EventTimeline() {
  const { events } = useSession();
  const ordered = [...events].reverse();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="size-4 text-primary" />
          Linha do Tempo
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            {events.length} eventos
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {ordered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Os eventos detectados aparecerão aqui.
          </p>
        ) : (
          <ScrollArea className="h-[320px] pr-3">
            <ul className="space-y-1">
              {ordered.map((event) => (
                <li
                  key={event.id}
                  className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: TYPE_COLOR[event.type] }}
                  />
                  <span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
                    {formatClock(event.timestamp)}
                  </span>
                  <span className="text-base leading-none">{event.emoji}</span>
                  <span className="flex-1 truncate">{event.label}</span>
                  {event.confidence !== undefined && (
                    <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                      {(event.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
