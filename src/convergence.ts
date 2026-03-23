// ============================================================
// Convergence — 三层收敛检测
// 1. 自然收敛：待解决问题=0 且所有角色有决策
// 2. 停滞检测：连续 2 轮问题数未减少
// 3. 轮次上限：round >= maxRounds
// ============================================================

import { countOpenQuestions, allHaveDecisions } from './blackboard.ts';
import { ROLES, type ConvergenceResult } from './types.ts';

const roleHeaders = ROLES.map(r => r.sectionHeader);

export class ConvergenceDetector {
  private questionHistory: number[] = [];

  check(blackboardContent: string, round: number, maxRounds: number): ConvergenceResult {
    const openQuestions = countOpenQuestions(blackboardContent, roleHeaders);
    this.questionHistory.push(openQuestions);

    // 层级 1：自然收敛
    if (openQuestions === 0 && allHaveDecisions(blackboardContent, roleHeaders)) {
      return {
        converged: true,
        reason: 'natural',
        openQuestions,
        details: '所有待解决问题已清零，所有角色有已确认决策',
      };
    }

    // 层级 2：停滞检测（连续 2 轮问题数未减少）
    if (this.questionHistory.length >= 3) {
      const len = this.questionHistory.length;
      const prev2 = this.questionHistory[len - 3]!;
      const prev1 = this.questionHistory[len - 2]!;
      const curr = this.questionHistory[len - 1]!;
      if (curr >= prev1 && prev1 >= prev2) {
        return {
          converged: true,
          reason: 'stall',
          openQuestions,
          details: `连续 2 轮问题数未减少 (${prev2} → ${prev1} → ${curr})，强制收敛`,
        };
      }
    }

    // 层级 3：轮次上限
    if (round >= maxRounds) {
      return {
        converged: true,
        reason: 'round_limit',
        openQuestions,
        details: `达到最大轮次 ${maxRounds}，强制收敛`,
      };
    }

    return {
      converged: false,
      reason: 'not_converged',
      openQuestions,
      details: `第 ${round} 轮，剩余 ${openQuestions} 个待解决问题`,
    };
  }

  reset(): void {
    this.questionHistory = [];
  }
}
