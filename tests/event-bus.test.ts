import { describe, it, expect } from 'bun:test';
import { EventBus } from '../src/event-bus.ts';

describe('EventBus', () => {
  it('注册和触发事件', () => {
    const bus = new EventBus();
    let received: any = null;
    bus.on('round:start', (payload) => { received = payload; });
    bus.emit('round:start', { round: 1, maxRounds: 5 });
    expect(received).toEqual({ round: 1, maxRounds: 5 });
  });

  it('多个处理器都被调用', () => {
    const bus = new EventBus();
    const calls: number[] = [];
    bus.on('round:start', () => { calls.push(1); });
    bus.on('round:start', () => { calls.push(2); });
    bus.emit('round:start', { round: 1, maxRounds: 5 });
    expect(calls).toEqual([1, 2]);
  });

  it('取消订阅', () => {
    const bus = new EventBus();
    let count = 0;
    const unsub = bus.on('round:start', () => { count++; });
    bus.emit('round:start', { round: 1, maxRounds: 5 });
    expect(count).toBe(1);
    unsub();
    bus.emit('round:start', { round: 2, maxRounds: 5 });
    expect(count).toBe(1);
  });

  it('处理器抛错不影响其他处理器', () => {
    const bus = new EventBus();
    let called = false;
    bus.on('round:start', () => { throw new Error('boom'); });
    bus.on('round:start', () => { called = true; });
    bus.emit('round:start', { round: 1, maxRounds: 5 });
    expect(called).toBe(true);
  });

  it('removeAll 清除所有处理器', () => {
    const bus = new EventBus();
    let count = 0;
    bus.on('round:start', () => { count++; });
    bus.on('role:start', () => { count++; });
    bus.removeAll();
    bus.emit('round:start', { round: 1, maxRounds: 5 });
    bus.emit('role:start', { round: 1, roleId: 'pm', roleName: '产品经理', model: 'test' });
    expect(count).toBe(0);
  });

  it('未注册事件的 emit 不报错', () => {
    const bus = new EventBus();
    expect(() => bus.emit('round:start', { round: 1, maxRounds: 5 })).not.toThrow();
  });
});
