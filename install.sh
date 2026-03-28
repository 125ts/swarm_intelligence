#!/bin/bash
# ============================================================
# Swarm Intelligence — Install as a Claude Code Skill
# Usage: git clone https://github.com/125ts/swarm_intelligence.git /tmp/swarm && /tmp/swarm/install.sh
# ============================================================

set -e

SKILL_DIR="$HOME/.claude/skills/swarm"
REPO_URL="https://github.com/125ts/swarm_intelligence.git"

echo "🤖 Installing Swarm Intelligence skill..."

# If running from inside the repo (already cloned)
if [ -f "$(dirname "$0")/skills/swarm/SKILL.md" ]; then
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

# Copy skill files
cp "$SOURCE_DIR/skills/swarm/SKILL.md" "$SKILL_DIR/SKILL.md"
cp -r "$SOURCE_DIR/prompts" "$SKILL_DIR/prompts"
cp -r "$SOURCE_DIR/templates" "$SKILL_DIR/templates"

# Cleanup temp dir
if [ -n "$CLONE_DIR" ] && [ -d "$CLONE_DIR" ]; then
  rm -rf "$CLONE_DIR"
fi

echo ""
echo "✅ Installed successfully!"
echo ""
echo "Usage:"
echo "  1. Open Claude Code in any project directory"
echo "  2. Type: /swarm Build a todo app with user auth and task management"
echo ""
echo "No API key needed — uses Claude Code's built-in capabilities."
echo "Generated code will appear in your current working directory."
