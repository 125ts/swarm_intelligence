---
name: swarm
description: |
  群体智能多角色协作系统。输入产品描述，PM、设计师、前端、后端、测试 5 个 AI 角色
  自动在黑板上多轮讨论、达成共识、生成完整代码。
  用法: /swarm 构建一个待办事项应用，支持注册登录
allowed-tools:
  - Bash
  - Read
user-invocable: true
---

# Swarm Intelligence — 群体智能多角色协作

收到用户的产品描述后，启动 5 个 AI 角色（PM、设计师、前端开发、后端开发、测试工程师）在黑板上讨论迭代，收敛后自动生成代码。

## 执行

1. 提取用户输入的产品描述（`/swarm` 后面的全部文字）
2. 定位 skill 目录和运行环境：

```bash
SWARM_SKILL="$HOME/.claude/skills/swarm"
if [ ! -f "$SWARM_SKILL/src/cli.ts" ]; then
  # 尝试项目级安装
  SWARM_SKILL="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
fi
echo "SKILL_DIR: $SWARM_SKILL"
echo "OUTPUT_DIR: $(pwd)"
[ -f "$SWARM_SKILL/src/cli.ts" ] && echo "READY" || echo "NOT_INSTALLED"
echo "API_KEY: ${ANTHROPIC_API_KEY:+set}"
```

如果输出 `NOT_INSTALLED`，告诉用户安装方法：
```
git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm && /tmp/swarm/install.sh
```

如果 `API_KEY` 未设置，提示用户运行 `export ANTHROPIC_API_KEY=your-key`。

3. 运行编排器（用 600 秒超时）：

```bash
cd "$SWARM_SKILL" && bun run src/cli.ts "{产品描述}" --output-dir "{当前工作目录的绝对路径}"
```

将 `{产品描述}` 替换为用户输入（双引号转义）。`{当前工作目录的绝对路径}` 替换为步骤 2 中 `pwd` 的值。

4. 完成后告诉用户：
   - 讨论经过几轮、如何收敛
   - 关键决策摘要（终端已输出）
   - 代码位置：当前目录下的 `backend/` 和 `frontend/`
   - 黑板全文：当前目录下的 `blackboard.md`
   - 内部日志：`.swarm/` 目录（轮次快照和运行日志）
   - 如何运行生成的项目

## 可选参数

用户可以附加选项：
- `--max-rounds 3` — 限制讨论轮次（默认 5）
- `--max-feedback-cycles 1` — 限制测试反馈次数（默认 2）

## 输出（直接在用户当前项目目录下）

```
./
├── blackboard.md        # 最终黑板（讨论记录）
├── backend/             # 后端代码
├── frontend/            # 前端代码
└── .swarm/              # 内部数据（可 gitignore）
    ├── rounds/          # 每轮快照
    └── run-log.jsonl    # 运行日志
```
