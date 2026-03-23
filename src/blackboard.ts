// ============================================================
// Blackboard — 黑板文档解析和读写
// 使用 remark/unified 解析 markdown，处理代码块内的 ## 安全
// ============================================================

import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import type { Root, Heading, Content } from 'mdast';
import type { BlackboardSection } from './types.ts';

const parser = unified().use(remarkParse);

/**
 * 将 AST 节点序列化回 markdown（简化实现，保留原始文本）
 * 我们不使用 remark-stringify 因为需要完全保留原始格式
 * 所以采用混合策略：用 remark-parse 确定节边界，用原始文本做实际操作
 */
interface SectionSpan {
  header: string;
  startLine: number;  // ## 行的行号（0-based）
  endLine: number;    // 下一个同级 ## 的行号，或文件末尾
}

/**
 * 从 markdown 原始文本中解析出所有 ## 节的行范围
 * 使用 remark AST 来安全处理代码块内的 ## 行
 */
function parseSectionSpans(content: string): SectionSpan[] {
  const tree = parser.parse(content) as Root;
  const lines = content.split('\n');
  const spans: SectionSpan[] = [];

  // 从 AST 中找到所有 depth=2 的标题节点
  const h2Nodes: Heading[] = [];
  for (const node of tree.children) {
    if (node.type === 'heading' && node.depth === 2 && node.position) {
      h2Nodes.push(node);
    }
  }

  for (let i = 0; i < h2Nodes.length; i++) {
    const node = h2Nodes[i]!;
    const startLine = node.position!.start.line - 1; // 转为 0-based
    const endLine = i + 1 < h2Nodes.length
      ? h2Nodes[i + 1]!.position!.start.line - 1
      : lines.length;

    // 提取标题文本（去掉 ## 前缀）
    const headerLine = lines[startLine] ?? '';
    const header = headerLine.replace(/^##\s+/, '').trim();

    spans.push({ header, startLine, endLine });
  }

  return spans;
}

/**
 * 读取黑板文件
 */
export async function readBlackboard(filePath: string): Promise<string> {
  return readFile(filePath, 'utf-8');
}

/**
 * 写入黑板文件（原子写入：先写临时文件，再重命名）
 */
export async function writeBlackboard(filePath: string, content: string): Promise<void> {
  const tmpPath = filePath + '.tmp';
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(tmpPath, content, 'utf-8');
  // Bun/Node rename is atomic on the same filesystem
  const fs = await import('node:fs/promises');
  await fs.rename(tmpPath, filePath);
}

/**
 * 提取指定角色的节内容
 */
export function extractSection(content: string, sectionHeader: string): BlackboardSection | null {
  const spans = parseSectionSpans(content);
  const lines = content.split('\n');

  const span = spans.find(s => s.header === sectionHeader);
  if (!span) return null;

  const sectionLines = lines.slice(span.startLine + 1, span.endLine);
  const sectionContent = sectionLines.join('\n');

  // 解析 ### 子节
  const subsections = new Map<string, string>();
  let currentSub: string | null = null;
  let currentLines: string[] = [];

  for (const line of sectionLines) {
    const h3Match = line.match(/^###\s+(.+)/);
    if (h3Match) {
      if (currentSub !== null) {
        subsections.set(currentSub, currentLines.join('\n').trim());
      }
      currentSub = h3Match[1]!.trim();
      currentLines = [];
    } else if (currentSub !== null) {
      currentLines.push(line);
    }
  }
  if (currentSub !== null) {
    subsections.set(currentSub, currentLines.join('\n').trim());
  }

  return { header: sectionHeader, content: sectionContent, subsections };
}

/**
 * 更新指定角色的节内容
 * 替换 ## {sectionHeader} 和下一个 ## 之间的全部内容
 */
export function updateSection(content: string, sectionHeader: string, newContent: string): string {
  const spans = parseSectionSpans(content);
  const lines = content.split('\n');

  const span = spans.find(s => s.header === sectionHeader);
  if (!span) {
    throw new Error(`SectionNotFoundError: 未找到节 "${sectionHeader}"`);
  }

  // 确保 newContent 中没有 ## 级别的标题（只允许 ### 及以下）
  const sanitized = sanitizeRoleOutput(newContent);

  const before = lines.slice(0, span.startLine + 1); // 包含 ## 行
  const after = lines.slice(span.endLine);

  return [...before, sanitized, ...after].join('\n');
}

/**
 * 清理角色输出：移除任何 ## 级别的标题（防止破坏其他角色的节）
 */
function sanitizeRoleOutput(content: string): string {
  return content.split('\n')
    .map(line => {
      // 如果是 ## 但不是 ### 或更深的标题，去掉它
      if (/^##\s+/.test(line) && !/^###/.test(line)) {
        return '### ' + line.replace(/^##\s+/, '');
      }
      return line;
    })
    .join('\n');
}

/**
 * 统计所有角色的待解决问题数量
 */
export function countOpenQuestions(content: string, roleHeaders: string[]): number {
  let total = 0;
  for (const header of roleHeaders) {
    const section = extractSection(content, header);
    if (!section) continue;
    const questionsContent = section.subsections.get('待解决问题') ?? '';
    // 统计 - 或 * 开头的行
    const lines = questionsContent.split('\n');
    for (const line of lines) {
      if (/^\s*[-*]\s+/.test(line)) {
        total++;
      }
    }
  }
  return total;
}

/**
 * 检查所有角色是否都有已确认决策
 */
export function allHaveDecisions(content: string, roleHeaders: string[]): boolean {
  for (const header of roleHeaders) {
    const section = extractSection(content, header);
    if (!section) return false;
    const decisions = section.subsections.get('已确认决策') ?? '';
    if (decisions.trim().length === 0) return false;
  }
  return true;
}

/**
 * 更新 Meta 节中的轮次和状态
 */
export function updateMeta(content: string, round: number, status: string): string {
  return content
    .replace(/- 当前轮次: \d+/, `- 当前轮次: ${round}`)
    .replace(/- 状态: \w+/, `- 状态: ${status}`);
}

/**
 * 保存轮次快照
 */
export async function saveSnapshot(content: string, workspacePath: string, round: number): Promise<void> {
  const roundsDir = join(workspacePath, 'rounds');
  await mkdir(roundsDir, { recursive: true });
  const snapshotPath = join(roundsDir, `round-${String(round).padStart(2, '0')}.md`);
  await writeFile(snapshotPath, content, 'utf-8');
}

/**
 * 从模板创建初始黑板
 */
export async function createBlackboard(
  templatePath: string,
  outputPath: string,
  projectName: string,
  productDescription: string
): Promise<string> {
  const template = await readFile(templatePath, 'utf-8');
  // XML 转义产品描述
  const escaped = productDescription
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const content = template
    .replace('{{PROJECT_NAME}}', projectName)
    .replace('{{PRODUCT_DESCRIPTION}}', escaped);

  await writeBlackboard(outputPath, content);
  return content;
}
