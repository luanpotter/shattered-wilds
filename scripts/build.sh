#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/build.sh

if ! command -v bun >/dev/null 2>&1; then
    echo "❌ Error: bun is not installed"
    exit 1
fi

exec bun "$(dirname "$0")/build.ts"
