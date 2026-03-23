// ============================================================
// Highlights (E6) — 收敛后生成关键决策摘要
// ============================================================

import { extractSection } from './blackboard.ts';
import { ROLES } from './types.ts';

export function generateHighlights(blackboardContent: string): string {
  const lines: string[] = ['📋 关键决策摘要', ''];

  for (const role of ROLES) {
    const section = extractSection(blackboardContent, role.sectionHeader);
    if (!section) continue;

    const decisions = section.subsections.get('已确认决策') ?? '';
    if (decisions.trim().length === 0) continue;

    lines.push(`**${role.name}**:`);
    // 提取决策条目
    for (const line of decisions.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        lines.push(`  ${trimmed}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}
