import type { AnalysisUpdate, TimelineEvent } from '@/models/types';

type Handler<T> = (payload: T) => void;

/**
 * pub/sub minimalista para dados de alta frequência (por frame)
 * mantém o fluxo de inferência fora do estado React, a UI assina
 * com throttle e o overlay lê via requestAnimationFrame
 */
class EventBus<Events extends Record<string, unknown>> {
  private handlers = new Map<keyof Events, Set<Handler<never>>>();

  on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => set.delete(handler as Handler<never>);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    this.handlers.get(event)?.forEach((handler) => (handler as Handler<Events[K]>)(payload));
  }
}

export interface AppEvents extends Record<string, unknown> {
  'analysis:update': AnalysisUpdate;
  'timeline:event': TimelineEvent;
}

export const eventBus = new EventBus<AppEvents>();
