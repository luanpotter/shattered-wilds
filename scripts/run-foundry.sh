#!/usr/bin/env bash
set -euo pipefail

# Runs a local Foundry VTT with the current versions of our system and the Hexagons module, in a test world.
# To see further changes, build the changed packages in another terminal and refresh the page.
#
# Requires the Node.js version of Foundry, from https://foundryvtt.com, with its main.js symlinked as `foundry` on the PATH.
#
# Usage: ./scripts/run-foundry.sh [foundry options...]
#
# Environment variables:
#   FOUNDRY_DATA  where to keep license, worlds, etc, with a folder per major version (default: ~/foundry-data)

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORLD="dev"
READY_MESSAGE="Server started and listening on port"

# Runs a command, showing its output only if it fails
quietly() {
    local output
    if ! output="$("$@" 2>&1)"; then
        echo "$output" >&2
        echo "❌ Failed: $*" >&2
        exit 1
    fi
}

# Creates a world with our system, that sets itself up when first opened
create_world() {
    mkdir -p "$1/data" "$1/scenes" "$1/scripts"
    cp "$ROOT/scripts/foundry-dev-world.mjs" "$1/scripts/setup.mjs"
    cat >"$1/world.json" <<EOF
{
  "id": "$WORLD",
  "title": "Dev",
  "system": "shattered-wilds",
  "systemVersion": "$(jq -r .version "$ROOT/packages/vtt/system.json")",
  "coreVersion": "$VERSION.$(jq -r .release.build "$PACKAGE")",
  "compatibility": { "minimum": "$VERSION", "verified": "$VERSION" },
  "esmodules": ["scripts/setup.mjs"]
}
EOF
}

if ! FOUNDRY="$(command -v foundry)"; then
    echo "❌ foundry not found. Symlink the main.js of its Node.js version as 'foundry' somewhere on your PATH." >&2
    exit 1
fi
MAIN="$(readlink -f "$FOUNDRY")"
PACKAGE="$(dirname "$MAIN")/package.json"

# Prefer the version pinned in .tool-versions, even if mise is not activated in this shell
BUN=(bun)
if command -v mise >/dev/null 2>&1; then
    BUN=(mise exec -- bun)
fi

echo "📦 Building..."
quietly "${BUN[@]}" install --cwd "$ROOT"
for package in commons d12 vtt hexagons; do
    quietly "${BUN[@]}" run --cwd "$ROOT/packages/$package" build
done

# Newer versions migrate the worlds they open, so each major version has its own data
VERSION="$(jq -r .release.generation "$PACKAGE")"
DATA="${FOUNDRY_DATA:-$HOME/foundry-data}/$VERSION"
LOG="$DATA/Logs/run-foundry.log"

mkdir -p "$DATA/Data/systems" "$DATA/Data/modules" "$DATA/Logs"
ln -sfnT "$ROOT/packages/vtt/dist/system" "$DATA/Data/systems/shattered-wilds"
ln -sfnT "$ROOT/packages/hexagons/dist/module" "$DATA/Data/modules/hexagons"

if [[ ! -d "$DATA/Data/worlds/$WORLD" ]]; then
    echo "🌍 Creating world '$WORLD'..."
    create_world "$DATA/Data/worlds/$WORLD"
fi

echo "🎲 Starting Foundry $VERSION..."
node "$MAIN" "--dataPath=$DATA" "--world=$WORLD" "$@" >"$LOG" 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true' EXIT

until grep -q "$READY_MESSAGE" "$LOG"; do
    if ! kill -0 "$PID" 2>/dev/null; then
        cat "$LOG" >&2
        echo "❌ Foundry failed to start" >&2
        exit 1
    fi
    sleep 0.2
done
PORT="$(grep -oP "$READY_MESSAGE \K\d+" "$LOG" | head -n 1)"

echo "📜 Logs in $LOG"
echo "✅ Ready, press Ctrl+C to stop: http://localhost:$PORT"

if ! wait "$PID"; then
    tail -n 30 "$LOG" >&2
    echo "❌ Foundry stopped unexpectedly" >&2
    exit 1
fi
