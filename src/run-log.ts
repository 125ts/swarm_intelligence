// ============================================================
// Run Log — 结构化日志，写入 workspace/run-log.jsonl
// 为 Phase 2 跨运行学习提供数据管道
// ============================================================

import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function appendRunLog(
  logPath: string,
  event: string,
  payload: Record<string, unknown>
): Promise<void> {
  await mkdir(dirname(logPath), { recursive: true });
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    event,
    ...payload,
  });
  await appendFile(logPath, entry + '\n', 'utf-8');
}
