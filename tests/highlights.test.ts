import { describe, it, expect } from 'bun:test';
import { generateHighlights } from '../src/highlights.ts';

const BLACKBOARD = `# Blackboard
## Meta
## 决策日志
## 产品经理
### 需求定义
### 待解决问题
### 已确认决策
- [轮次 1] 使用 JWT 认证
- [轮次 2] MVP 包含注册登录
## 设计师
### UI/UX 方案
### 待解决问题
### 已确认决策
- [轮次 1] 响应式布局
## 前端开发
### 技术架构
### 待解决问题
### 已确认决策
- [轮次 1] React + TypeScript
## 后端开发
### 技术架构
### 待解决问题
### 已确认决策
- [轮次 1] Express + PostgreSQL
## 测试工程师
### 测试策略
### 待解决问题
### 已确认决策
- [轮次 1] Jest 测试框架
`;

describe('generateHighlights', () => {
  it('生成包含所有角色决策的摘要', () => {
    const output = generateHighlights(BLACKBOARD);
    expect(output).toContain('产品经理');
    expect(output).toContain('JWT 认证');
    expect(output).toContain('React + TypeScript');
    expect(output).toContain('Express + PostgreSQL');
  });

  it('包含标题', () => {
    const output = generateHighlights(BLACKBOARD);
    expect(output).toContain('关键决策摘要');
  });
});
