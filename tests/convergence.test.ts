import { describe, it, expect } from 'bun:test';
import { ConvergenceDetector } from '../src/convergence.ts';

function makeBlackboard(questions: Record<string, string[]>, decisions: Record<string, string[]>): string {
  const roles = ['产品经理', '设计师', '前端开发', '后端开发', '测试工程师'];
  let md = '# Blackboard\n## Meta\n- 当前轮次: 1\n- 状态: discussing\n## 决策日志\n';

  for (const role of roles) {
    md += `\n## ${role}\n`;
    md += `### 待解决问题\n`;
    for (const q of (questions[role] ?? [])) {
      md += `- ${q}\n`;
    }
    md += `### 已确认决策\n`;
    for (const d of (decisions[role] ?? [])) {
      md += `- ${d}\n`;
    }
  }
  return md;
}

describe('ConvergenceDetector', () => {
  it('自然收敛：问题为0且所有角色有决策', () => {
    const detector = new ConvergenceDetector();
    const bb = makeBlackboard(
      {},
      {
        '产品经理': ['[轮次 1] 决策A'],
        '设计师': ['[轮次 1] 决策B'],
        '前端开发': ['[轮次 1] 决策C'],
        '后端开发': ['[轮次 1] 决策D'],
        '测试工程师': ['[轮次 1] 决策E'],
      }
    );
    const result = detector.check(bb, 1, 5);
    expect(result.converged).toBe(true);
    expect(result.reason).toBe('natural');
    expect(result.openQuestions).toBe(0);
  });

  it('有问题未解决时不收敛', () => {
    const detector = new ConvergenceDetector();
    const bb = makeBlackboard(
      { '产品经理': ['问题1'] },
      {
        '产品经理': ['决策'],
        '设计师': ['决策'],
        '前端开发': ['决策'],
        '后端开发': ['决策'],
        '测试工程师': ['决策'],
      }
    );
    const result = detector.check(bb, 1, 5);
    expect(result.converged).toBe(false);
    expect(result.reason).toBe('not_converged');
  });

  it('问题为0但缺少决策时不收敛', () => {
    const detector = new ConvergenceDetector();
    const bb = makeBlackboard(
      {},
      {
        '产品经理': ['决策'],
        '设计师': ['决策'],
        // 前端、后端、测试缺少决策
      }
    );
    const result = detector.check(bb, 1, 5);
    expect(result.converged).toBe(false);
  });

  it('停滞检测：连续2轮问题未减少', () => {
    const detector = new ConvergenceDetector();
    const allDecisions = {
      '产品经理': ['决策'],
      '设计师': ['决策'],
      '前端开发': ['决策'],
      '后端开发': ['决策'],
      '测试工程师': ['决策'],
    };

    // 轮次 1: 3 个问题
    const bb1 = makeBlackboard({ '产品经理': ['q1', 'q2', 'q3'] }, allDecisions);
    detector.check(bb1, 1, 5);

    // 轮次 2: 3 个问题（未减少）
    const bb2 = makeBlackboard({ '产品经理': ['q1', 'q2', 'q3'] }, allDecisions);
    detector.check(bb2, 2, 5);

    // 轮次 3: 3 个问题（连续 2 轮未减少）
    const bb3 = makeBlackboard({ '产品经理': ['q1', 'q2', 'q3'] }, allDecisions);
    const result = detector.check(bb3, 3, 5);
    expect(result.converged).toBe(true);
    expect(result.reason).toBe('stall');
  });

  it('轮次上限强制收敛', () => {
    const detector = new ConvergenceDetector();
    const bb = makeBlackboard(
      { '产品经理': ['问题'] },
      { '产品经理': ['决策'] }
    );
    const result = detector.check(bb, 5, 5);
    expect(result.converged).toBe(true);
    expect(result.reason).toBe('round_limit');
  });

  it('reset 清除历史', () => {
    const detector = new ConvergenceDetector();
    const allDecisions = {
      '产品经理': ['决策'],
      '设计师': ['决策'],
      '前端开发': ['决策'],
      '后端开发': ['决策'],
      '测试工程师': ['决策'],
    };
    const bb = makeBlackboard({ '产品经理': ['q1'] }, allDecisions);
    detector.check(bb, 1, 5);
    detector.check(bb, 2, 5);
    detector.reset();
    // reset 后不应该触发停滞检测
    const result = detector.check(bb, 3, 5);
    expect(result.reason).not.toBe('stall');
  });
});
