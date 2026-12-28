#!/usr/bin/env bash
set -euo pipefail

# Runs a local Foundry VTT with the current versions of our system and the Hexagons module, in a test world.
# It also has the other modules that we support: Dice So Nice, and Bar Brawl if it is installed.
# To see further changes, build the changed packages in another terminal and refresh the page.
#
# Requires the Node.js version of Foundry, from https://foundryvtt.com, with its main.js symlinked as `foundry` on the PATH.
#
# Usage: ./scripts/run-foundry.sh [--reset] [foundry options...]
#   --reset  deletes the test world with everything in it, so that it is created again
#
# Environment variables:
#   FOUNDRY_DATA  where to keep license, worlds, etc, with a folder per major version (default: ~/foundry-data)

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORLD="dev"
READY_MESSAGE="Server started and listening on port"
DICE_SO_NICE_VERSION="6.4.6"
DICE_SO_NICE_URL="https://gitlab.com/riccisi/foundryvtt-dice-so-nice/-/jobs/artifacts/$DICE_SO_NICE_VERSION/raw/dist/dice-so-nice.zip?job=build"

RESET=false
if [[ "${1:-}" == "--reset" ]]; then
    RESET=true
    shift
fi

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
    cat >"$1/world.json" <<EOF
{
  "id": "$WORLD",
  "title": "Dev",
  "system": "shattered-wilds",
  "systemVersion": "$(jq -r .version "$ROOT/packages/vtt/system.json")",
  "coreVersion": "$VERSION.$(jq -r .release.build "$PACKAGE")",
  "compatibility": { "minimum": "$VERSION", "verified": "$VERSION" },
  "esmodules": ["scripts/setup.js"]
}
EOF
}

# Only warns if it fails, as Foundry also works without it
install_dice_so_nice() {
    local target="$1" temp
    temp="$(mktemp -d)"
    echo "📥 Downloading Dice So Nice $DICE_SO_NICE_VERSION..."
    if curl -fsSL "$DICE_SO_NICE_URL" -o "$temp/module.zip" && unzip -q "$temp/module.zip" -d "$temp/module"; then
        mv "$temp/module" "$target"
    else
        echo "⚠️  Could not install Dice So Nice, continuing without it" >&2
    fi
    rm -rf "$temp"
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
for package in commons emojis d12 vtt hexagons; do
    quietly "${BUN[@]}" run --cwd "$ROOT/packages/$package" build
done

# Newer versions migrate the worlds they open, so each major version has its own data
VERSION="$(jq -r .release.generation "$PACKAGE")"
DATA="${FOUNDRY_DATA:-$HOME/foundry-data}/$VERSION"
LOG="$DATA/Logs/run-foundry.log"

mkdir -p "$DATA/Data/systems" "$DATA/Data/modules" "$DATA/Logs"
ln -sfnT "$ROOT/packages/vtt/dist/system" "$DATA/Data/systems/shattered-wilds"
ln -sfnT "$ROOT/packages/hexagons/dist/module" "$DATA/Data/modules/hexagons"

if "$RESET"; then
    if pgrep -f -- "--dataPath=$DATA " >/dev/null; then
        echo "❌ Foundry is still running, stop it before deleting its world" >&2
        exit 1
    fi
    echo "🗑️  Deleting world '$WORLD'..."
    rm -rf "$DATA/Data/worlds/$WORLD"
fi
if [[ ! -d "$DATA/Data/worlds/$WORLD" ]]; then
    echo "🌍 Creating world '$WORLD'..."
    create_world "$DATA/Data/worlds/$WORLD"
fi
cp "$ROOT/packages/vtt/dist/dev-world.js" "$DATA/Data/worlds/$WORLD/scripts/setup.js"

if [[ ! -d "$DATA/Data/modules/dice-so-nice" ]]; then
    install_dice_so_nice "$DATA/Data/modules/dice-so-nice"
fi
# GitLab only lets browsers download this one, so neither we nor the setup screen of Foundry can install it
if [[ ! -f "$DATA/Data/modules/barbrawl/module.json" ]]; then
    echo "⚠️  Bar Brawl is missing, so tokens will not have all 3 bars. To install it:"
    echo "    1. Open the manifest of its latest version in a browser, from https://foundryvtt.com/packages/barbrawl"
    echo "    2. Download the zip from the \"download\" link in it"
    echo "    3. Extract it to $DATA/Data/modules/barbrawl, with module.json directly inside"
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
