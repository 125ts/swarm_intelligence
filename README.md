# Swarm Intelligence

> Multi-role AI collaboration system — a [Claude Code](https://docs.anthropic.com/en/docs/claude-code) Skill

[中文文档](./README.zh-CN.md)

Give it a product description, and 5 AI roles (PM, Designer, Frontend Dev, Backend Dev, Tester) will automatically discuss on a shared blackboard, reach consensus, and generate a complete full-stack codebase — with tests, compilation checks, and integration review.

## Prerequisites

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) installed and working

## Install

**One-liner** (clone + install):

```bash
git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm && /tmp/swarm/install.sh
```

This copies the skill files to `~/.claude/skills/swarm/`. No API keys or external dependencies needed — it runs entirely within Claude Code.

To verify, open Claude Code and type `/swarm` — you should see it in the slash command list.

## Usage

Open Claude Code in any project directory and type:

```
/swarm Build a todo app with user auth, CRUD tasks, and priority sorting
```

That's it. The system will:

1. **Discuss** — 5 AI roles debate architecture, API contracts, UI design, and test strategy on a shared blackboard (2-5 rounds, auto-converges)
2. **Generate** — Backend code first, then frontend (reading actual backend source to align), then tests
3. **Review** — Integration review agent cross-validates frontend/backend across 7 dimensions
4. **Verify** — TypeScript compilation check (auto-fix up to 3 rounds) + test run

Output lands in your current directory:

```
./
├── blackboard.md        # Full discussion record (decisions, trade-offs)
├── backend/             # Backend code (complete, runnable)
├── frontend/            # Frontend code (complete, runnable)
└── .swarm/
    └── rounds/          # Per-round snapshots (for debugging/review)
```

## How It Works

```
You: /swarm <product description>
              |
     Create blackboard.md
              |
  +-- Discussion loop (up to 5 rounds) --------+
  |  PM → Designer → Frontend → Backend → Tester  |
  |  Each role: reads full blackboard,             |
  |             responds to others' questions,     |
  |             updates own section                |
  +------------------------------------------------+
              | (converged)
  Code generation:
     1. Backend (with security + aggregation rules)
     2. Frontend (reads actual backend source code)
     3. Tests (reads actual source, matches mocks)
     4. Integration review (7-dimension cross-check)
              |
  Compile + test verification (auto-fix loop)
              |
     Complete project in your directory
```

### Convergence

| Condition | Action |
|-----------|--------|
| All open questions resolved + every role has decisions | Proceed to code generation |
| Questions not decreasing for 2 consecutive rounds | Force convergence with arbiter decisions |
| Reached 5 rounds | Force convergence |

### Code Generation Quality Controls

The system applies several structural safeguards during code generation:

- **Backend security rules**: IDOR prevention (userId in every query), Zod schema validation for JSONB, httpOnly cookies for refresh tokens, SSE connection cleanup
- **Data aggregation rules**: Time-series APIs must GROUP BY date, not return raw records
- **Frontend-backend alignment**: Frontend agent reads actual backend source code (routes, schemas, auth middleware) — not just blackboard descriptions
- **Field coverage**: Every backend schema field must have a corresponding frontend form control
- **Integration review**: 7-dimension cross-validation (API paths, request/response formats, enum values, field coverage, auth flow, SSE frames, dependency compatibility)
- **Compile-fix loop**: TypeScript strict mode check with auto-repair (up to 3 rounds)

## Project Structure

```
skills/swarm/SKILL.md       # Orchestrator logic (the skill entry point)
prompts/
  product-manager.md        # PM role prompt
  designer.md               # Designer role prompt
  frontend.md               # Frontend dev prompt (with backend alignment rules)
  backend.md                # Backend dev prompt (with security + aggregation rules)
  tester.md                 # Tester prompt (with field coverage checks)
templates/
  blackboard.md             # Blackboard template (shared state format)
install.sh                  # Installer script
```

The orchestrator (SKILL.md) uses Claude Code's Agent tool to spawn subagents for each role. Each subagent reads the full blackboard, thinks from its role's perspective, and returns its section update. The orchestrator writes updates back to the blackboard and manages the discussion/codegen lifecycle.

## Uninstall

```bash
rm -rf ~/.claude/skills/swarm
```

## License

MIT
