# Swarm Intelligence

> 群体智能多角色协作系统 — Claude Code Skill

[English](./README.md)

输入产品描述，5 个 AI 角色（PM、设计师、前端、后端、测试）自动在黑板上多轮讨论、达成共识、生成完整代码。

## 安装

```bash
git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm
/tmp/swarm/install.sh
```

需要 [Bun](https://bun.sh)（安装脚本会自动安装）和 `ANTHROPIC_API_KEY` 环境变量。

## 使用

在任意项目目录打开 Claude Code，输入：

```
/swarm 构建一个待办事项应用，支持注册登录、任务增删改查、按优先级排序
```

生成结果直接输出到当前目录：

```
./
├── blackboard.md        # 完整讨论记录
├── backend/             # 后端代码
├── frontend/            # 前端代码
└── .swarm/              # 内部数据（可 gitignore）
    ├── rounds/          # 每轮快照（可回溯）
    └── run-log.jsonl    # 结构化日志
```

## 工作原理

```
用户输入产品描述
       ↓
  创建黑板 (blackboard.md)
       ↓
  ┌─ 讨论循环 (最多5轮) ──────────────┐
  │  PM → 设计师 → 前端 → 后端 → 测试  │
  │  每个角色: 读黑板全文 → 写自己区域  │
  │  编排器: 收敛检测 → 保存快照        │
  └──────────────────────────────────┘
       ↓ 收敛 (问题清零 / 停滞 / 上限)
  代码生成: 后端+前端(并行) → 测试
       ↓
  自动运行测试 → 失败则反馈修复(最多2轮)
       ↓
  输出完整项目
```

### 收敛检测

| 层级 | 条件 | 行为 |
|------|------|------|
| 自然收敛 | 待解决问题=0 + 所有角色有决策 | 进入代码生成 |
| 停滞检测 | 连续2轮问题数未减少 | 强制收敛 |
| 轮次上限 | 达到5轮 | 强制收敛 |

### 模型策略

- **PM + 测试工程师**: claude-opus-4-6（深度推理）
- **设计师 / 前端 / 后端**: claude-sonnet-4-6（执行效率）

## 选项

```
/swarm <描述> --max-rounds 3 --max-feedback-cycles 1
```

| 选项 | 默认 | 说明 |
|------|------|------|
| `--max-rounds` | 5 | 最大讨论轮次 |
| `--max-feedback-cycles` | 2 | 测试失败后最大修复轮次 |

## 开发

```bash
git clone https://github.com/125ts/swarm_intelligence.git
cd swarm_intelligence
bun install
bun test           # 38 个测试
bun run src/cli.ts "你的产品描述"
```

## License

MIT
