#!/usr/bin/env bun
// ============================================================
// CLI — 命令行入口
// 用法: bun run src/cli.ts "产品描述" --output-dir /path/to/project
// skill 安装后，SKILL.md 调用此脚本
// ============================================================

import { resolve } from 'node:path';
import { parseCliArgs, resolveConfig } from './config.ts';
import { run } from './orchestrator.ts';

const HELP = `
群体智能 — AI 团队多角色协作系统

用法:
  bun run src/cli.ts <产品描述> [选项]

选项:
  --max-rounds <N>           最大讨论轮次 (默认: 5)
  --max-feedback-cycles <N>  最大反馈循环次数 (默认: 2)
  --output-dir <path>        输出目录 (默认: 当前目录)
  --enable-learning          启用跨运行学习 (Phase 2)
  --enable-role-emergence    启用角色涌现 (Phase 3)
  --enable-tournament        启用 Prompt 进化赛 (Phase 4)

示例:
  bun run src/cli.ts "构建一个待办事项应用，支持注册登录、任务增删改查、按优先级排序"
`;

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }

  const cliArgs = parseCliArgs(args);

  if (!cliArgs.productDescription.trim()) {
    console.error('错误: 请提供产品描述');
    console.log(HELP);
    process.exit(1);
  }

  // skill 自身根目录（prompts、templates 在这里）
  const skillRoot = resolve(import.meta.dir, '..');
  // 用户项目目录（输出写到这里）
  const outputDir = resolve(cliArgs.outputDir ?? process.cwd());
  const config = await resolveConfig(cliArgs, outputDir);

  if (!config.apiKey) {
    console.error('错误: 请设置环境变量 ANTHROPIC_API_KEY');
    process.exit(1);
  }

  console.log('🤖 群体智能 — 启动多角色协作');
  console.log(`📝 产品描述: ${cliArgs.productDescription.slice(0, 80)}...`);
  console.log(`⚙️  配置: 最大轮次=${config.maxRounds}, 反馈循环=${config.maxFeedbackCycles}`);
  console.log(`📂 输出目录: ${outputDir}/`);

  try {
    await run(cliArgs.productDescription, config, skillRoot, outputDir);
  } catch (err) {
    console.error('\n❌ 运行失败:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

main();
