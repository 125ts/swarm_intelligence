// ============================================================
// Terminal UI (E2) — 彩色角色名、收敛进度条、轮次计数器
// ============================================================

import type { EventBus } from './event-bus.ts';

const COLORS: Record<string, string> = {
  pm:       '\x1b[36m',   // cyan
  designer: '\x1b[35m',   // magenta
  frontend: '\x1b[33m',   // yellow
  backend:  '\x1b[32m',   // green
  tester:   '\x1b[31m',   // red
};
const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';

function progressBar(current: number, total: number, width = 20): string {
  const filled = Math.round((current / Math.max(total, 1)) * width);
  const empty = width - filled;
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}]`;
}

export function attachTerminalUI(bus: EventBus): void {
  bus.on('round:start', ({ round, maxRounds }) => {
    console.log(`\n${BOLD}═══ 第 ${round} 轮讨论 ${progressBar(round, maxRounds)} (${round}/${maxRounds}) ═══${RESET}`);
  });

  bus.on('role:start', ({ roleId, roleName, model }) => {
    const color = COLORS[roleId] ?? '';
    console.log(`  ${color}▶ ${roleName}${RESET} ${DIM}(${model})${RESET}`);
  });

  bus.on('role:complete', ({ roleId, tokensIn, tokensOut, durationMs }) => {
    const color = COLORS[roleId] ?? '';
    console.log(`  ${color}✓${RESET} ${DIM}${tokensIn}+${tokensOut} tokens, ${(durationMs / 1000).toFixed(1)}s${RESET}`);
  });

  bus.on('role:error', ({ roleId, error }) => {
    const color = COLORS[roleId] ?? '';
    console.log(`  ${color}✗ 错误: ${error}${RESET}`);
  });

  bus.on('convergence:check', ({ round, openQuestions, converged, reason }) => {
    if (converged) {
      console.log(`\n${BOLD}\x1b[32m✓ 收敛！${RESET} ${reason} (第 ${round} 轮)`);
    } else {
      console.log(`  ${DIM}待解决问题: ${openQuestions}${RESET}`);
    }
  });

  bus.on('codegen:start', ({ phase }) => {
    const labels: Record<string, string> = { backend: '后端', frontend: '前端', tests: '测试' };
    console.log(`\n${BOLD}⚡ 生成${labels[phase] ?? phase}代码...${RESET}`);
  });

  bus.on('codegen:complete', ({ phase, filesCount }) => {
    console.log(`  ✓ ${filesCount} 个文件`);
  });

  bus.on('test:result', ({ passed, failed, framework }) => {
    const status = failed === 0 ? '\x1b[32m全部通过' : `\x1b[31m${failed} 个失败`;
    console.log(`\n${BOLD}🧪 测试结果${RESET} (${framework}): ${passed} 通过, ${status}${RESET}`);
  });

  bus.on('feedback:start', ({ cycle, maxCycles }) => {
    console.log(`\n${BOLD}\x1b[33m🔄 反馈循环 ${cycle}/${maxCycles}${RESET}`);
  });

  bus.on('cost:update', ({ totalTokensIn, totalTokensOut, estimatedCostUsd }) => {
    console.log(`${DIM}  💰 累计: ${totalTokensIn + totalTokensOut} tokens ≈ $${estimatedCostUsd.toFixed(4)} (估算值，以 Anthropic 官方定价为准)${RESET}`);
  });

  bus.on('run:complete', ({ rounds, converged, totalFiles, testsPassed }) => {
    console.log(`\n${BOLD}═══ 运行完成 ═══${RESET}`);
    console.log(`  轮次: ${rounds}`);
    console.log(`  收敛: ${converged ? '是' : '否（强制）'}`);
    console.log(`  生成文件: ${totalFiles}`);
    console.log(`  测试: ${testsPassed ? '\x1b[32m通过' : '\x1b[31m未通过'}${RESET}`);
  });
}
