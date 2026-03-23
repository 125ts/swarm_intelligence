import { describe, it, expect } from 'bun:test';
import {
  extractSection, updateSection, countOpenQuestions,
  allHaveDecisions, updateMeta, createBlackboard,
} from '../src/blackboard.ts';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const SAMPLE_BLACKBOARD = `# Blackboard: 测试项目

## Meta
- 产品描述: <product_description>测试产品</product_description>
- 当前轮次: 1
- 状态: discussing

## 决策日志

## 产品经理
### 需求定义
用户认证模块
### 用户故事
As a user, I want to login
### 待解决问题
- 是否需要 OAuth?
- 密码强度要求是什么?
### 已确认决策
- [轮次 1] 使用 JWT 认证

## 设计师
### UI/UX 方案
顶部导航 + 主内容区
### 组件层级
App > Header > LoginForm
### 待解决问题
- 移动端布局如何处理?
### 已确认决策
- [轮次 1] 响应式设计

## 前端开发
### 技术架构
React + TypeScript
### API 契约 (客户端)
POST /api/auth/login
### 待解决问题
### 已确认决策
- [轮次 1] 使用 React 18

## 后端开发
### 技术架构
Node.js + Express
### API 契约 (服务端)
POST /api/auth/login
### 数据库设计
users: id, email, password_hash
### 待解决问题
### 已确认决策
- [轮次 1] PostgreSQL

## 测试工程师
### 测试策略
单元测试 + 集成测试
### 测试用例
TC-001: 登录成功
### 风险与边界情况
[风险等级: 高] SQL 注入
### 待解决问题
- 前后端 API 契约中 login 返回格式是否一致?
### 已确认决策
- [轮次 1] Jest 测试框架
`;

describe('extractSection', () => {
  it('提取产品经理节', () => {
    const section = extractSection(SAMPLE_BLACKBOARD, '产品经理');
    expect(section).not.toBeNull();
    expect(section!.header).toBe('产品经理');
    expect(section!.subsections.get('需求定义')).toContain('用户认证模块');
  });

  it('提取子节内容', () => {
    const section = extractSection(SAMPLE_BLACKBOARD, '设计师');
    expect(section!.subsections.get('UI/UX 方案')).toContain('顶部导航');
    expect(section!.subsections.get('组件层级')).toContain('LoginForm');
  });

  it('不存在的节返回 null', () => {
    expect(extractSection(SAMPLE_BLACKBOARD, '不存在的角色')).toBeNull();
  });

  it('处理空子节', () => {
    const section = extractSection(SAMPLE_BLACKBOARD, '前端开发');
    expect(section!.subsections.get('待解决问题')).toBe('');
  });
});

describe('updateSection', () => {
  it('更新指定角色的节内容', () => {
    const newContent = `### 需求定义
更新后的需求
### 用户故事
新故事
### 待解决问题
### 已确认决策
- [轮次 2] 新决策`;

    const updated = updateSection(SAMPLE_BLACKBOARD, '产品经理', newContent);
    const section = extractSection(updated, '产品经理');
    expect(section!.subsections.get('需求定义')).toContain('更新后的需求');
  });

  it('不影响其他角色的内容', () => {
    const updated = updateSection(SAMPLE_BLACKBOARD, '产品经理', '### 需求定义\n新内容\n### 已确认决策\n新决策');
    const designer = extractSection(updated, '设计师');
    expect(designer!.subsections.get('UI/UX 方案')).toContain('顶部导航');
  });

  it('对不存在的节抛出错误', () => {
    expect(() => updateSection(SAMPLE_BLACKBOARD, '不存在', '内容')).toThrow('SectionNotFoundError');
  });

  it('清理 ## 级别标题为 ###', () => {
    const malicious = '## 我要破坏黑板\n### 需求定义\n正常内容\n### 已确认决策\n决策';
    const updated = updateSection(SAMPLE_BLACKBOARD, '产品经理', malicious);
    // 不应该有多余的 ## 标题
    const pmSection = extractSection(updated, '产品经理');
    expect(pmSection).not.toBeNull();
    // 设计师节应该仍然存在且完整
    const designerSection = extractSection(updated, '设计师');
    expect(designerSection).not.toBeNull();
  });
});

describe('countOpenQuestions', () => {
  const headers = ['产品经理', '设计师', '前端开发', '后端开发', '测试工程师'];

  it('正确统计待解决问题数量', () => {
    const count = countOpenQuestions(SAMPLE_BLACKBOARD, headers);
    // PM: 2, 设计师: 1, 前端: 0, 后端: 0, 测试: 1 = 4
    expect(count).toBe(4);
  });

  it('空黑板返回 0', () => {
    const empty = `# Blackboard
## 产品经理
### 待解决问题
### 已确认决策`;
    expect(countOpenQuestions(empty, ['产品经理'])).toBe(0);
  });
});

describe('allHaveDecisions', () => {
  const headers = ['产品经理', '设计师', '前端开发', '后端开发', '测试工程师'];

  it('所有角色都有决策时返回 true', () => {
    expect(allHaveDecisions(SAMPLE_BLACKBOARD, headers)).toBe(true);
  });

  it('有角色缺少决策时返回 false', () => {
    const noDecision = SAMPLE_BLACKBOARD.replace(
      '- [轮次 1] 使用 React 18',
      ''
    );
    expect(allHaveDecisions(noDecision, headers)).toBe(false);
  });
});

describe('updateMeta', () => {
  it('更新轮次和状态', () => {
    const updated = updateMeta(SAMPLE_BLACKBOARD, 3, 'converged');
    expect(updated).toContain('- 当前轮次: 3');
    expect(updated).toContain('- 状态: converged');
  });
});

describe('代码块内的 ## 安全', () => {
  it('代码块内的 ## 不被识别为节边界', () => {
    const withCodeBlock = `# Blackboard

## 产品经理
### 需求定义
示例代码:
\`\`\`markdown
## 这不是一个真正的节
这是代码块内容
\`\`\`
### 待解决问题
### 已确认决策
- 决策

## 设计师
### UI/UX 方案
设计内容
### 待解决问题
### 已确认决策
- 决策`;

    const pm = extractSection(withCodeBlock, '产品经理');
    expect(pm).not.toBeNull();
    expect(pm!.subsections.get('需求定义')).toContain('示例代码');

    const designer = extractSection(withCodeBlock, '设计师');
    expect(designer).not.toBeNull();
    expect(designer!.subsections.get('UI/UX 方案')).toContain('设计内容');
  });
});

describe('createBlackboard', () => {
  it('从模板创建黑板并转义 XML', async () => {
    const tmpDir = join(tmpdir(), `swarm-test-${Date.now()}`);
    await mkdir(tmpDir, { recursive: true });

    const templatePath = join(tmpDir, 'template.md');
    await writeFile(templatePath, '# Blackboard: {{PROJECT_NAME}}\n## Meta\n- 产品描述: <product_description>{{PRODUCT_DESCRIPTION}}</product_description>');

    const outputPath = join(tmpDir, 'blackboard.md');
    const content = await createBlackboard(templatePath, outputPath, '测试', '<script>alert(1)</script>');

    expect(content).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(content).not.toContain('<script>');
  });
});
