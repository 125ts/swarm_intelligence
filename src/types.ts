// ============================================================
// Swarm Intelligence — 类型定义和角色注册表
// ============================================================

export interface Role {
  id: string;
  name: string;           // 中文角色名（黑板节头）
  sectionHeader: string;  // 黑板 ## 节头
  promptFile: string;     // prompts/ 下的文件
  model: string;          // API 模型 ID
}

export const ROLES: readonly Role[] = [
  { id: 'pm',       name: '产品经理',   sectionHeader: '产品经理',   promptFile: 'prompts/product-manager.md', model: 'claude-opus-4-6' },
  { id: 'designer', name: '设计师',     sectionHeader: '设计师',     promptFile: 'prompts/designer.md',         model: 'claude-sonnet-4-6' },
  { id: 'frontend', name: '前端开发',   sectionHeader: '前端开发',   promptFile: 'prompts/frontend.md',         model: 'claude-sonnet-4-6' },
  { id: 'backend',  name: '后端开发',   sectionHeader: '后端开发',   promptFile: 'prompts/backend.md',          model: 'claude-sonnet-4-6' },
  { id: 'tester',   name: '测试工程师', sectionHeader: '测试工程师', promptFile: 'prompts/tester.md',           model: 'claude-opus-4-6' },
] as const;

export interface BlackboardSection {
  header: string;       // ## 节头
  content: string;      // 节内容（不含 ## 行）
  subsections: Map<string, string>; // ### 子节
}

export interface ConvergenceResult {
  converged: boolean;
  reason: 'natural' | 'stall' | 'round_limit' | 'not_converged';
  openQuestions: number;
  details: string;
}

export interface RoleResponse {
  roleId: string;
  content: string;
  tokensIn: number;
  tokensOut: number;
  durationMs: number;
}

export interface CodeGenFile {
  path: string;
  content: string;
}

export interface CodeGenResult {
  files: CodeGenFile[];
  phase: 'backend' | 'frontend' | 'tests';
}

export interface TestResult {
  passed: number;
  failed: number;
  errors: string[];
  framework: string;
}

export interface RunConfig {
  maxRounds: number;
  maxFeedbackCycles: number;
  modelsOverride?: Record<string, string>;
  enableLearning?: boolean;
  enableRoleEmergence?: boolean;
  enableTournament?: boolean;
  apiKey?: string;
}

export const DEFAULT_CONFIG: RunConfig = {
  maxRounds: 5,
  maxFeedbackCycles: 2,
};

// EventBus 事件类型
export type SwarmEvents = {
  'round:start':       { round: number; maxRounds: number };
  'role:start':        { round: number; roleId: string; roleName: string; model: string };
  'role:complete':     { round: number; roleId: string; tokensIn: number; tokensOut: number; durationMs: number };
  'role:error':        { round: number; roleId: string; error: string };
  'convergence:check': { round: number; openQuestions: number; converged: boolean; reason: string };
  'codegen:start':     { phase: 'backend' | 'frontend' | 'tests' };
  'codegen:complete':  { phase: 'backend' | 'frontend' | 'tests'; filesCount: number };
  'test:result':       { passed: number; failed: number; errors: string[]; framework: string };
  'feedback:start':    { cycle: number; maxCycles: number };
  'cost:update':       { totalTokensIn: number; totalTokensOut: number; estimatedCostUsd: number };
  'run:complete':      { rounds: number; converged: boolean; totalFiles: number; testsPassed: boolean };
};

// 成本常量（基于 Anthropic 官方定价，估算值）
export const COST_PER_TOKEN = {
  'claude-opus-4-6':   { input: 15 / 1_000_000, output: 75 / 1_000_000 },
  'claude-sonnet-4-6': { input: 3 / 1_000_000,  output: 15 / 1_000_000 },
} as const;

export type ModelId = keyof typeof COST_PER_TOKEN;
