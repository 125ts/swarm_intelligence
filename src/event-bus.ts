// ============================================================
// EventBus — 类型安全的事件系统
// ============================================================

import type { SwarmEvents } from './types.ts';

type EventHandler<T> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<string, Set<EventHandler<unknown>>>();

  on<K extends keyof SwarmEvents>(event: K, handler: EventHandler<SwarmEvents[K]>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    const set = this.handlers.get(event)!;
    set.add(handler as EventHandler<unknown>);
    return () => { set.delete(handler as EventHandler<unknown>); };
  }

  emit<K extends keyof SwarmEvents>(event: K, payload: SwarmEvents[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const handler of set) {
      try {
        handler(payload);
      } catch (err) {
        console.error(`[EventBus] handler error for ${event}:`, err);
      }
    }
  }

  removeAll(): void {
    this.handlers.clear();
  }
}
