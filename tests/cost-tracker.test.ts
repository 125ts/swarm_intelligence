import { describe, it, expect } from 'bun:test';
import { EventBus } from '../src/event-bus.ts';
import { CostTracker } from '../src/cost-tracker.ts';

describe('CostTracker', () => {
  it('累积 token 用量', () => {
    const bus = new EventBus();
    const tracker = new CostTracker(bus);

    bus.emit('role:complete', { round: 1, roleId: 'pm', tokensIn: 1000, tokensOut: 500, durationMs: 2000 });
    expect(tracker.totalTokensIn).toBe(1000);
    expect(tracker.totalTokensOut).toBe(500);

    bus.emit('role:complete', { round: 1, roleId: 'designer', tokensIn: 800, tokensOut: 400, durationMs: 1500 });
    expect(tracker.totalTokensIn).toBe(1800);
    expect(tracker.totalTokensOut).toBe(900);
  });

  it('计算估算成本 > 0', () => {
    const bus = new EventBus();
    const tracker = new CostTracker(bus);

    bus.emit('role:complete', { round: 1, roleId: 'pm', tokensIn: 10000, tokensOut: 5000, durationMs: 3000 });
    expect(tracker.estimatedCostUsd).toBeGreaterThan(0);
  });

  it('触发 cost:update 事件', () => {
    const bus = new EventBus();
    const tracker = new CostTracker(bus);
    let updateReceived = false;

    bus.on('cost:update', () => { updateReceived = true; });
    bus.emit('role:complete', { round: 1, roleId: 'pm', tokensIn: 100, tokensOut: 50, durationMs: 1000 });

    expect(updateReceived).toBe(true);
  });
});
