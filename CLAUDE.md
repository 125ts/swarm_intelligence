# Swarm Intelligence - 群体智能多角色协作系统

基于黑板模式（Blackboard Pattern）的多角色 AI 协作系统。输入产品描述，PM、设计师、前后端开发、测试 5 个角色自动讨论迭代，达成共识后生成代码。

## 使用方式

```
/swarm 构建一个待办事项应用，支持用户注册登录、任务增删改查、按优先级排序
```

## 架构

- `skills/swarm/SKILL.md` — Claude Code skill 定义（`/swarm` 入口）
- `src/orchestrator.ts` — 主编排器，管理讨论循环和代码生成
- `src/role-dispatcher.ts` — Anthropic API 调用，角色 prompt 加载
- `src/blackboard.ts` — 黑板文档解析（remark/unified）
- `src/convergence.ts` — 三层收敛检测
- `prompts/*.md` — 5 个角色的 prompt 文件
- `templates/blackboard.md` — 黑板模板

## 运行时输出（在用户当前目录）

- `blackboard.md` — 黑板文档（共享状态）
- `backend/` / `frontend/` — 生成的代码
- `.swarm/rounds/` — 每轮讨论快照
- `.swarm/run-log.jsonl` — 结构化日志

## 工作流

1. 编排器读取产品描述，创建黑板
2. 讨论循环（最多 5 轮）：PM → 设计师 → 前端 → 后端 → 测试，每个角色读黑板全文、更新自己区域
3. 收敛检测：待解决问题归零 → 进入代码生成
4. 代码生成：后端 → 前端 → 测试 → 验证
