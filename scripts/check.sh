#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/check.sh [--fix] [project...]

SCRIPT="$(dirname "$0")/check.ts"

# Prefer the version pinned in .tool-versions, even if mise is not activated in this shell (e.g. git hooks)
if command -v mise >/dev/null 2>&1; then
    exec mise exec -- bun "$SCRIPT" "$@"
fi

if ! command -v bun >/dev/null 2>&1; then
    echo "❌ Error: bun is not installed"
    exit 1
fi

exec bun "$SCRIPT" "$@"
