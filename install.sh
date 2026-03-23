#!/bin/bash
# ============================================================
# Swarm Intelligence — Install as a Claude Code Skill
# Usage: git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm && /tmp/swarm/install.sh
# ============================================================

set -e

SKILL_DIR="$HOME/.claude/skills/swarm"
REPO_URL="https://github.com/125ts/swarm_intelligence.git"

echo "🤖 Installing Swarm Intelligence skill..."

# Check bun
if ! command -v bun &>/dev/null; then
  echo "📦 Installing Bun..."
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi

# If running from inside the repo (already cloned)
if [ -f "$(dirname "$0")/src/cli.ts" ]; then
  SOURCE_DIR="$(cd "$(dirname "$0")" && pwd)"
else
  # Install from network: clone to temp dir
  CLONE_DIR=$(mktemp -d -t swarm-install)
  echo "📥 Downloading source..."
  git clone --depth 1 "$REPO_URL" "$CLONE_DIR"
  SOURCE_DIR="$CLONE_DIR"
fi

# Create skill directory
echo "📂 Installing to $SKILL_DIR"
rm -rf "$SKILL_DIR"
mkdir -p "$SKILL_DIR"

# Copy files
cp -r "$SOURCE_DIR/src" "$SKILL_DIR/src"
cp -r "$SOURCE_DIR/prompts" "$SKILL_DIR/prompts"
cp -r "$SOURCE_DIR/templates" "$SKILL_DIR/templates"
cp "$SOURCE_DIR/package.json" "$SKILL_DIR/"
cp "$SOURCE_DIR/tsconfig.json" "$SKILL_DIR/"

# Install SKILL.md (user-level skill)
cp "$SOURCE_DIR/skills/swarm/SKILL.md" "$SKILL_DIR/SKILL.md"

# Install dependencies
echo "📦 Installing dependencies..."
cd "$SKILL_DIR" && bun install --production

# Cleanup temp dir
if [ -n "$CLONE_DIR" ] && [ -d "$CLONE_DIR" ]; then
  rm -rf "$CLONE_DIR"
fi

echo ""
echo "✅ Installed successfully!"
echo ""
echo "Usage:"
echo "  1. Set ANTHROPIC_API_KEY environment variable"
echo "  2. Open Claude Code in any project directory"
echo "  3. Type: /swarm Build a todo app with user auth and task management"
echo ""
echo "Generated code will appear in your current working directory."
