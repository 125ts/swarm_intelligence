// ============================================================
// Config — 配置文件 + CLI 覆盖
// 优先级: CLI 参数 > swarm.config.ts > 默认值
// ============================================================

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_CONFIG, type RunConfig } from './types.ts';

interface ConfigFile {
  maxRounds?: number;
  maxFeedbackCycles?: number;
  models?: Record<string, string>;
  enableLearning?: boolean;
  enableRoleEmergence?: boolean;
  enableTournament?: boolean;
}

async function loadConfigFile(projectRoot: string): Promise<ConfigFile> {
  const configPath = join(projectRoot, 'swarm.config.ts');
  if (!existsSync(configPath)) return {};

  try {
    const mod = await import(configPath);
    return (mod.default ?? mod) as ConfigFile;
  } catch {
    console.warn('[Config] 无法加载 swarm.config.ts，使用默认配置');
    return {};
  }
}

export interface CliArgs {
  productDescription: string;
  maxRounds?: number;
  maxFeedbackCycles?: number;
  outputDir?: string;
  enableLearning?: boolean;
  enableRoleEmergence?: boolean;
  enableTournament?: boolean;
}

export function parseCliArgs(args: string[]): CliArgs {
  const result: CliArgs = { productDescription: '' };
  const positional: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    switch (arg) {
      case '--max-rounds':
        result.maxRounds = Number(args[++i]);
        break;
      case '--max-feedback-cycles':
        result.maxFeedbackCycles = Number(args[++i]);
        break;
      case '--output-dir':
        result.outputDir = args[++i];
        break;
      case '--enable-learning':
        result.enableLearning = true;
        break;
      case '--enable-role-emergence':
        result.enableRoleEmergence = true;
        break;
      case '--enable-tournament':
        result.enableTournament = true;
        break;
      default:
        if (!arg.startsWith('--')) {
          positional.push(arg);
        }
    }
  }

  result.productDescription = positional.join(' ');
  return result;
}

export async function resolveConfig(cliArgs: CliArgs, projectRoot: string): Promise<RunConfig> {
  const file = await loadConfigFile(projectRoot);

  return {
    maxRounds: cliArgs.maxRounds ?? file.maxRounds ?? DEFAULT_CONFIG.maxRounds,
    maxFeedbackCycles: cliArgs.maxFeedbackCycles ?? file.maxFeedbackCycles ?? DEFAULT_CONFIG.maxFeedbackCycles,
    modelsOverride: file.models,
    enableLearning: cliArgs.enableLearning ?? file.enableLearning ?? false,
    enableRoleEmergence: cliArgs.enableRoleEmergence ?? file.enableRoleEmergence ?? false,
    enableTournament: cliArgs.enableTournament ?? file.enableTournament ?? false,
    apiKey: process.env['ANTHROPIC_API_KEY'],
  };
}
