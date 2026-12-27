#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
compiler="${BLOOD_BIN:-$HOME/.blood/toolchains/v0.0.24/blood}"
if ! "$compiler" --version | grep -Fq 'blood 0.0.24 '; then
  echo 'Install Blood 0.0.24 or set BLOOD_BIN to that specific compiler.' >&2
  exit 2
fi
export XDG_CACHE_HOME="${XDG_CACHE_HOME:-$HOME/.cache}/six-dads-blood/0.0.24/$(printf %s "$root" | cksum | cut -d" " -f1)"
export BLOOD_DB="$XDG_CACHE_HOME/store"
export BLOOD_DAEMON=0
mkdir -p "$XDG_CACHE_HOME" "$root/.build"
cd "$root/game"
case "$1" in
  build)
    BLOOD_CPU=-mno-simd128 "$compiler" build race --release --target wasm32-unknown-unknown --emit cdylib -o "$root/site/play/race.wasm"
    chmod 0644 "$root/site/play/race.wasm" ;;
  *) "$compiler" "$@" ;;
esac
