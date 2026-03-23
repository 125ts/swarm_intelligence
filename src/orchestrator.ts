// ============================================================
// Orchestrator — 主编排器
// init → 讨论循环 → 收敛 → 代码生成 → 测试 → 反馈循环
// ============================================================

import { join } from 'node:path';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { EventBus } from './event-bus.ts';
import {
  createBlackboard, readBlackboard, writeBlackboard,
  updateSection, updateMeta, saveSnapshot, extractSection,
} from './blackboard.ts';
import { ConvergenceDetector } from './convergence.ts';
import { RoleDispatcher } from './role-dispatcher.ts';
import { CostTracker } from './cost-tracker.ts';
import { attachTerminalUI } from './terminal-ui.ts';
import { generateHighlights } from './highlights.ts';
import { ROLES, type RunConfig, type CodeGenFile, type TestResult } from './types.ts';
import { appendRunLog } from './run-log.ts';

export async function run(
  productDescription: string,
  config: RunConfig,
  skillRoot: string,   // skill 安装目录（prompts、templates）
  outputDir?: string,   // 用户项目目录（workspace 输出到这里）
): Promise<void> {
  // 验证输入
  if (!productDescription.trim()) {
    throw new Error('产品描述不能为空');
  }

  const targetDir = outputDir ?? skillRoot;

  const bus = new EventBus();
  attachTerminalUI(bus);
  const costTracker = new CostTracker(bus);
  const convergenceDetector = new ConvergenceDetector();
  const dispatcher = new RoleDispatcher(config.apiKey, skillRoot);

  const workspacePath = targetDir;
  const blackboardPath = join(workspacePath, 'blackboard.md');
  const templatePath = join(skillRoot, 'templates', 'blackboard.md');
  const outputPath = workspacePath;  // 代码直接输出到当前目录
  const runLogPath = join(workspacePath, '.swarm', 'run-log.jsonl');
  const roundsDir = join(workspacePath, '.swarm', 'rounds');

  // 创建内部目录（.swarm 存放轮次快照和日志）
  await mkdir(roundsDir, { recursive: true });

  // 提取项目名（取产品描述前 20 个字符）
  const projectName = productDescription.slice(0, 20).replace(/[^\w\u4e00-\u9fff]/g, '');

  // ===== 阶段一：初始化黑板 =====
  console.log('\n🚀 创建黑板...');
  let blackboard = await createBlackboard(templatePath, blackboardPath, projectName, productDescription);

  // ===== 阶段二：讨论循环 =====
  let round = 0;
  let converged = false;
  let convergenceReason = '';

  while (round < config.maxRounds) {
    round++;
    blackboard = updateMeta(blackboard, round, 'discussing');
    bus.emit('round:start', { round, maxRounds: config.maxRounds });

    // 顺序执行每个角色（后面的角色能看到前面角色的最新输出）
    for (const role of ROLES) {
      bus.emit('role:start', { round, roleId: role.id, roleName: role.name, model: role.model });

      try {
        const response = await dispatcher.invoke(role, blackboard, round);
        blackboard = updateSection(blackboard, role.sectionHeader, response.content);
        bus.emit('role:complete', {
          round, roleId: role.id,
          tokensIn: response.tokensIn, tokensOut: response.tokensOut,
          durationMs: response.durationMs,
        });

        await appendRunLog(runLogPath, 'role:complete', {
          round, roleId: role.id, tokensIn: response.tokensIn, tokensOut: response.tokensOut,
        });
      } catch (err: unknown) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        bus.emit('role:error', { round, roleId: role.id, error: errorMsg });
        await appendRunLog(runLogPath, 'role:error', { round, roleId: role.id, error: errorMsg });
        // 跳过该角色本轮，保留上轮内容
      }

      // 每个角色执行后写入黑板（确保下一个角色能看到）
      await writeBlackboard(blackboardPath, blackboard);
    }

    // 保存轮次快照
    await saveSnapshot(blackboard, join(workspacePath, '.swarm'), round);

    // 收敛检测
    const result = convergenceDetector.check(blackboard, round, config.maxRounds);
    bus.emit('convergence:check', {
      round, openQuestions: result.openQuestions, converged: result.converged, reason: result.details,
    });
    await appendRunLog(runLogPath, 'convergence:check', {
      round, openQuestions: result.openQuestions, converged: result.converged, reason: result.reason,
    });

    if (result.converged) {
      converged = true;
      convergenceReason = result.reason;
      blackboard = updateMeta(blackboard, round, 'converged');
      await writeBlackboard(blackboardPath, blackboard);
      break;
    }
  }

  // ===== 讨论高亮 (E6) =====
  const highlights = generateHighlights(blackboard);
  console.log('\n' + highlights);

  // ===== 阶段三：代码生成 =====
  blackboard = updateMeta(blackboard, round, 'coding');
  await writeBlackboard(blackboardPath, blackboard);

  const client = new Anthropic({ apiKey: config.apiKey });
  let allFiles: CodeGenFile[] = [];

  // 并行生成后端和前端代码
  bus.emit('codegen:start', { phase: 'backend' });
  bus.emit('codegen:start', { phase: 'frontend' });

  const [backendResult, frontendResult] = await Promise.allSettled([
    generateCode(client, blackboard, 'backend', outputPath),
    generateCode(client, blackboard, 'frontend', outputPath),
  ]);

  if (backendResult.status === 'fulfilled') {
    allFiles.push(...backendResult.value);
    bus.emit('codegen:complete', { phase: 'backend', filesCount: backendResult.value.length });
  } else {
    console.error('后端代码生成失败:', backendResult.reason);
  }

  if (frontendResult.status === 'fulfilled') {
    allFiles.push(...frontendResult.value);
    bus.emit('codegen:complete', { phase: 'frontend', filesCount: frontendResult.value.length });
  } else {
    console.error('前端代码生成失败:', frontendResult.reason);
  }

  // 串行生成测试代码（需要看到前后端代码）
  bus.emit('codegen:start', { phase: 'tests' });
  try {
    const testFiles = await generateCode(client, blackboard, 'tests', outputPath, allFiles);
    allFiles.push(...testFiles);
    bus.emit('codegen:complete', { phase: 'tests', filesCount: testFiles.length });
  } catch (err) {
    console.error('测试代码生成失败:', err);
  }

  // 写入所有文件
  for (const file of allFiles) {
    const filePath = join(outputPath, file.path);
    await mkdir(join(filePath, '..'), { recursive: true });
    await writeFile(filePath, file.content, 'utf-8');
  }

  // ===== 阶段四：E1 质量反馈循环 =====
  let testsPassed = false;
  const testResult = await runTests(outputPath);

  if (testResult) {
    bus.emit('test:result', testResult);
    testsPassed = testResult.failed === 0;

    // 反馈循环（最多 maxFeedbackCycles 轮）
    for (let cycle = 1; cycle <= config.maxFeedbackCycles && !testsPassed; cycle++) {
      bus.emit('feedback:start', { cycle, maxCycles: config.maxFeedbackCycles });

      // 将测试失败信息注入黑板
      const feedbackContent = `\n### 测试反馈 (循环 ${cycle})\n测试失败:\n${testResult.errors.map(e => `- ${e}`).join('\n')}`;
      const testerSection = extractSection(blackboard, '测试工程师');
      if (testerSection) {
        blackboard = updateSection(blackboard, '测试工程师', testerSection.content + feedbackContent);
        await writeBlackboard(blackboardPath, blackboard);
      }

      // 重新生成代码（简化：重新生成全部）
      const fixFiles = await generateCode(client, blackboard, 'backend', outputPath);
      for (const file of fixFiles) {
        const filePath = join(outputPath, file.path);
        await mkdir(join(filePath, '..'), { recursive: true });
        await writeFile(filePath, file.content, 'utf-8');
      }

      // 重新运行测试
      const retestResult = await runTests(outputPath);
      if (retestResult) {
        bus.emit('test:result', retestResult);
        testsPassed = retestResult.failed === 0;
      }
    }

    if (!testsPassed) {
      console.log('\n⚠️  自动修复未能通过所有测试，请手动检查');
    }
  }

  // ===== 完成 =====
  blackboard = updateMeta(blackboard, round, 'complete');
  await writeBlackboard(blackboardPath, blackboard);

  bus.emit('run:complete', {
    rounds: round,
    converged,
    totalFiles: allFiles.length,
    testsPassed,
  });

  await appendRunLog(runLogPath, 'run:complete', {
    rounds: round, converged, convergenceReason,
    totalFiles: allFiles.length, testsPassed,
    costUsd: costTracker.estimatedCostUsd,
    tokensIn: costTracker.totalTokensIn,
    tokensOut: costTracker.totalTokensOut,
  });
}

// ===== 代码生成辅助函数 =====

async function generateCode(
  client: Anthropic,
  blackboard: string,
  phase: 'backend' | 'frontend' | 'tests',
  outputPath: string,
  existingFiles?: CodeGenFile[],
): Promise<CodeGenFile[]> {
  const phasePrompts: Record<string, string> = {
    backend: '基于黑板中的架构决策，生成后端代码（服务端代码、数据库模型、API 路由）。',
    frontend: '基于黑板中的设计和 API 契约，生成前端代码（组件、页面、样式）。',
    tests: '基于黑板中的测试策略和测试用例，为已有代码生成测试文件。',
  };

  const existingContext = existingFiles
    ? `\n\n已生成的文件列表:\n${existingFiles.map(f => `- ${f.path}`).join('\n')}`
    : '';

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    system: `你是一个代码生成器。${phasePrompts[phase]}

输出严格的 JSON 格式：{ "files": [{ "path": "相对路径", "content": "文件内容" }] }
路径规则：
- 后端代码放在 backend/ 目录
- 前端代码放在 frontend/ 目录
- 测试文件和源码同目录（*.test.ts / *.spec.ts）
- 禁止使用 .. 或绝对路径
- 不要输出 JSON 以外的内容`,
    messages: [{
      role: 'user',
      content: `黑板内容:\n${blackboard}${existingContext}\n\n请生成 ${phase} 代码：`,
    }],
  });

  const text = response.content
    .filter(b => b.type === 'text')
    .map(b => b.text)
    .join('');

  // 提取 JSON（处理可能的 markdown 代码块包裹）
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`JSONParseError: ${phase} 代码生成返回无效 JSON`);
  }

  const parsed = JSON.parse(jsonMatch[0]);

  // 运行时校验 LLM 输出结构
  if (!parsed || !Array.isArray(parsed.files)) {
    throw new Error(`JSONParseError: ${phase} 返回的 JSON 缺少 files 数组`);
  }

  // 安全验证：类型检查 + 拒绝路径穿越
  const safeFiles: CodeGenFile[] = [];
  for (const f of parsed.files) {
    if (typeof f?.path !== 'string' || typeof f?.content !== 'string') {
      console.warn(`⚠️  跳过无效文件条目: ${JSON.stringify(f).slice(0, 100)}`);
      continue;
    }
    if (f.path.includes('..') || f.path.startsWith('/')) {
      console.warn(`⚠️  SecurityError: 拒绝可疑路径 ${f.path}`);
      continue;
    }
    safeFiles.push({ path: f.path, content: f.content });
  }

  return safeFiles;
}

// ===== 测试运行辅助函数 =====

async function runTests(outputPath: string): Promise<TestResult | null> {
  // 检测测试框架
  const pkgJsonPath = join(outputPath, 'package.json');
  const pyProjectPath = join(outputPath, 'pyproject.toml');
  const requirementsPath = join(outputPath, 'requirements.txt');

  if (existsSync(pkgJsonPath)) {
    try {
      const pkg = JSON.parse(await readFile(pkgJsonPath, 'utf-8'));
      const testScript = pkg.scripts?.test;
      if (!testScript) return null;

      // 安装依赖
      const install = Bun.spawn(['bun', 'install'], { cwd: outputPath, stdout: 'pipe', stderr: 'pipe' });
      await install.exited;

      // 运行测试（60 秒超时）
      const test = Bun.spawn(['bun', 'test'], {
        cwd: outputPath, stdout: 'pipe', stderr: 'pipe',
        timeout: 60_000,
      } as any);

      const exitCode = await test.exited;
      const stdout = await new Response(test.stdout).text();
      const stderr = await new Response(test.stderr).text();

      return parseTestOutput(stdout + stderr, exitCode, 'bun test');
    } catch (err) {
      return { passed: 0, failed: 1, errors: [String(err)], framework: 'bun test' };
    }
  }

  if (existsSync(pyProjectPath) || existsSync(requirementsPath)) {
    try {
      if (existsSync(requirementsPath)) {
        const pip = Bun.spawn(['pip', 'install', '-r', 'requirements.txt'], {
          cwd: outputPath, stdout: 'pipe', stderr: 'pipe',
        });
        const pipExit = await pip.exited;
        if (pipExit !== 0) {
          return { passed: 0, failed: 0, errors: ['依赖安装失败'], framework: 'pytest' };
        }
      }

      const test = Bun.spawn(['pytest', '--tb=short', '-q'], {
        cwd: outputPath, stdout: 'pipe', stderr: 'pipe',
        timeout: 60_000,
      } as any);

      const exitCode = await test.exited;
      const stdout = await new Response(test.stdout).text();
      return parseTestOutput(stdout, exitCode, 'pytest');
    } catch (err) {
      return { passed: 0, failed: 1, errors: [String(err)], framework: 'pytest' };
    }
  }

  console.log('ℹ️  未找到测试运行器，输出手动验证清单');
  return null;
}

function parseTestOutput(output: string, exitCode: number, framework: string): TestResult {
  // 简化解析：统计 pass/fail
  const passMatch = output.match(/(\d+)\s+pass/i);
  const failMatch = output.match(/(\d+)\s+fail/i);
  const passed = passMatch ? Number(passMatch[1]) : (exitCode === 0 ? 1 : 0);
  const failed = failMatch ? Number(failMatch[1]) : (exitCode !== 0 ? 1 : 0);

  const errors: string[] = [];
  if (exitCode !== 0) {
    // 提取错误行（简化）
    const lines = output.split('\n').filter(l => l.includes('Error') || l.includes('FAIL'));
    errors.push(...lines.slice(0, 10));
  }

  return { passed, failed, errors, framework };
}
