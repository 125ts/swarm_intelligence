// ============================================================
// Cost Tracker (E7) — Token 用量和 API 成本追踪
// ============================================================

import type { EventBus } from './event-bus.ts';
import { COST_PER_TOKEN, type ModelId } from './types.ts';

export class CostTracker {
  totalTokensIn = 0;
  totalTokensOut = 0;
  private bus: EventBus;

  constructor(bus: EventBus) {
    this.bus = bus;
    bus.on('role:complete', ({ tokensIn, tokensOut }) => {
      this.totalTokensIn += tokensIn;
      this.totalTokensOut += tokensOut;
      this.emitUpdate();
    });
  }

  get estimatedCostUsd(): number {
    // 使用加权平均（混合模型：大约 40% Opus, 60% Sonnet）
    // 精确计算需要按每次调用的模型分别计费，这里用简化方式
    const opusRate = COST_PER_TOKEN['claude-opus-4-6'];
    const sonnetRate = COST_PER_TOKEN['claude-sonnet-4-6'];
    // PM + Tester = 2/5 用 Opus, 其余 3/5 用 Sonnet
    const avgInputRate = (2 * opusRate.input + 3 * sonnetRate.input) / 5;
    const avgOutputRate = (2 * opusRate.output + 3 * sonnetRate.output) / 5;
    return this.totalTokensIn * avgInputRate + this.totalTokensOut * avgOutputRate;
  }

  private emitUpdate(): void {
    this.bus.emit('cost:update', {
      totalTokensIn: this.totalTokensIn,
      totalTokensOut: this.totalTokensOut,
      estimatedCostUsd: this.estimatedCostUsd,
    });
  }
}
