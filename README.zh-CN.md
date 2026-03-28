# Swarm Intelligence

> 群体智能多角色协作系统 — [Claude Code](https://docs.anthropic.com/en/docs/claude-code) Skill

[English](./README.md)

输入产品描述，5 个 AI 角色（PM、设计师、前端、后端、测试）自动在黑板上多轮讨论、达成共识，然后生成完整的全栈代码 — 包含测试、编译检查和集成审查。

## 前提条件

- 已安装并可用 [Claude Code](https://docs.anthropic.com/en/docs/claude-code)

## 安装

**一行命令**（克隆 + 安装）：

```bash
git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm && /tmp/swarm/install.sh
```

安装脚本会将 skill 文件复制到 `~/.claude/skills/swarm/`。不需要额外的 API key 或外部依赖 — 完全在 Claude Code 内运行。

安装后，打开 Claude Code 输入 `/swarm`，应该能在斜杠命令列表中看到。

## 使用方式

在任意项目目录中打开 Claude Code，输入：

```
/swarm 构建一个待办事项应用，支持注册登录、任务增删改查、按优先级排序
```

系统会自动完成以下流程：

1. **讨论** — 5 个 AI 角色在黑板上讨论架构、API 契约、UI 设计、测试策略（2-5 轮，自动收敛）
2. **生成** — 先生成后端代码，再生成前端（读取后端实际源码对齐），再生成测试
3. **审查** — 集成审查 agent 从 7 个维度交叉验证前后端一致性
4. **验证** — TypeScript 编译检查（自动修复最多 3 轮）+ 运行测试

生成结果直接输出到当前目录：

```
./
├── blackboard.md        # 完整讨论记录（决策、权衡过程）
├── backend/             # 后端代码（完整可运行）
├── frontend/            # 前端代码（完整可运行）
└── .swarm/
    └── rounds/          # 每轮讨论快照（可回溯调试）
```

## 工作原理

```
你输入: /swarm <产品描述>
              ↓
     创建 blackboard.md
              ↓
  ┌─ 讨论循环 (最多5轮) ──────────────┐
  │  PM → 设计师 → 前端 → 后端 → 测试  │
  │  每个角色: 读取完整黑板,            │
  │           回应其他角色的问题,        │
  │           更新自己的区域             │
  └──────────────────────────────────┘
              ↓ (收敛)
  代码生成:
     1. 后端 (含安全规则 + 聚合规则)
     2. 前端 (读取后端实际源码对齐)
     3. 测试 (读取源码, mock 匹配依赖注入)
     4. 集成审查 (7 维交叉验证)
              ↓
  编译 + 测试验证 (自动修复循环)
              ↓
     完整项目输出到当前目录
```

### 收敛检测

| 条件 | 行为 |
|------|------|
| 所有待解决问题清零 + 每个角色都有决策 | 进入代码生成 |
| 连续 2 轮问题数未减少 | 强制收敛，编排器裁决 |
| 达到 5 轮 | 强制收敛 |

### 代码质量保障

系统在代码生成阶段内置了多项结构性保障：

- **后端安全规则**：IDOR 防护（每个查询含 userId 过滤）、Zod schema 校验 JSONB、httpOnly cookie 存 refresh token、SSE 连接清理
- **数据聚合规则**：时序 API 必须按天 GROUP BY，不能直接返回原始记录
- **前后端对齐**：前端 agent 读取后端实际源码（路由、schema、认证中间件），不靠黑板描述猜测
- **字段覆盖**：后端 schema 的每个字段，前端表单必须有对应输入控件
- **集成审查**：7 维交叉验证（API 路径、请求/响应格式、枚举值、字段覆盖、认证流程、SSE 帧格式、依赖兼容性）
- **编译修复循环**：TypeScript 严格模式检查 + 自动修复（最多 3 轮）

## 项目结构

```
skills/swarm/SKILL.md       # 编排器逻辑 (skill 入口)
prompts/
  product-manager.md        # PM 角色 prompt
  designer.md               # 设计师角色 prompt
  frontend.md               # 前端角色 prompt (含后端对齐规则)
  backend.md                # 后端角色 prompt (含安全规则 + 聚合规则)
  tester.md                 # 测试角色 prompt (含字段覆盖检查)
templates/
  blackboard.md             # 黑板模板 (共享状态格式)
install.sh                  # 安装脚本
```

编排器（SKILL.md）使用 Claude Code 的 Agent 工具为每个角色创建子 agent。每个子 agent 读取完整黑板，从自身角色视角思考，返回更新内容。编排器将更新写回黑板，管理整个讨论和代码生成生命周期。

## 卸载

```bash
rm -rf ~/.claude/skills/swarm
```

## License

MIT
