# Swarm Intelligence

> Multi-role AI collaboration system — a Claude Code Skill

[中文文档](./README.zh-CN.md)

Give it a product description, and 5 AI roles (PM, Designer, Frontend Dev, Backend Dev, Tester) will automatically discuss on a shared blackboard, reach consensus, and generate a complete codebase.

## Install

```bash
git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm
/tmp/swarm/install.sh
```

Requires [Bun](https://bun.sh) (auto-installed by the script) and the `ANTHROPIC_API_KEY` environment variable.

## Usage

Open Claude Code in any project directory and type:

```
/swarm Build a todo app with user auth, CRUD tasks, and priority sorting
```

Output goes directly into your current directory:

```
./
├── blackboard.md        # Full discussion record
├── backend/             # Backend code
├── frontend/            # Frontend code
└── .swarm/              # Internal data (gitignore-safe)
    ├── rounds/          # Per-round snapshots
    └── run-log.jsonl    # Structured log
```

## How It Works

```
User enters product description
       |
  Create blackboard (blackboard.md)
       |
  +-- Discussion loop (up to 5 rounds) ------+
  |  PM -> Designer -> Frontend -> Backend -> Tester  |
  |  Each role: read full blackboard -> update own section  |
  |  Orchestrator: convergence check -> save snapshot       |
  +-------------------------------------------------------+
       | Converged (questions=0 / stall / limit)
  Code generation: backend+frontend (parallel) -> tests
       |
  Auto-run tests -> fix on failure (up to 2 cycles)
       |
  Output complete project
```

### Convergence Detection

| Level | Condition | Action |
|-------|-----------|--------|
| Natural | Open questions = 0 + all roles have decisions | Proceed to codegen |
| Stall | Questions not decreasing for 2 rounds | Force convergence |
| Round limit | Reached 5 rounds | Force convergence |

### Model Strategy

- **PM + Tester**: claude-opus-4-6 (deep reasoning)
- **Designer / Frontend / Backend**: claude-sonnet-4-6 (execution speed)

## Options

```
/swarm <description> --max-rounds 3 --max-feedback-cycles 1
```

| Option | Default | Description |
|--------|---------|-------------|
| `--max-rounds` | 5 | Max discussion rounds |
| `--max-feedback-cycles` | 2 | Max test-fix cycles after codegen |

## Development

```bash
git clone https://github.com/125ts/swarm_intelligence.git
cd swarm_intelligence
bun install
bun test           # 38 tests
bun run src/cli.ts "Your product description"
```

## Architecture

```
src/
├── cli.ts              # CLI entry point
├── orchestrator.ts     # Main loop: discuss -> converge -> codegen -> test
├── blackboard.ts       # Markdown parsing (remark/unified)
├── convergence.ts      # 3-tier convergence detection
├── role-dispatcher.ts  # Anthropic API calls with retry
├── event-bus.ts        # Typed event system
├── terminal-ui.ts      # Colored terminal output
├── cost-tracker.ts     # Token usage & cost estimation
├── highlights.ts       # Post-convergence decision summary
└── run-log.ts          # JSONL structured logging

prompts/                # Role prompt files (5 roles)
templates/              # Blackboard template
skills/swarm/SKILL.md   # Claude Code skill definition
```

## License

MIT
