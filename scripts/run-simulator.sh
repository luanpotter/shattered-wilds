#!/usr/bin/env bash
set -euo pipefail

# Runs the simulator locally, reloading on changes to its code.
# Changes to commons, emojis or d12 require running this again, as the simulator uses their built versions.
#
# Usage: ./scripts/run-simulator.sh [vite options...]

ROOT="$(dirname "$0")/.."

# Prefer the version pinned in .tool-versions, even if mise is not activated in this shell
BUN=(bun)
if command -v mise >/dev/null 2>&1; then
    BUN=(mise exec -- bun)
fi

"${BUN[@]}" install --cwd "$ROOT"
"${BUN[@]}" run --cwd "$ROOT/packages/commons" build
"${BUN[@]}" run --cwd "$ROOT/packages/emojis" build
"${BUN[@]}" run --cwd "$ROOT/packages/d12" build
exec "${BUN[@]}" run --cwd "$ROOT/packages/simulator" dev "$@"
