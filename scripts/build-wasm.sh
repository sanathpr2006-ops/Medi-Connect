#!/usr/bin/env bash
# Rebuild the Rust core engine to WebAssembly.
#
# Output (JS glue + .wasm) is written to src/wasm/ and committed to the
# repo, so deployment builds (e.g. Vercel) do not need a Rust toolchain.
# Run this script only when the Rust code in crates/mediconnect-core
# changes.
#
# Requirements: Rust with the wasm32-unknown-unknown target
#   rustup target add wasm32-unknown-unknown
# and wasm-pack (fetched on demand via npx).
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"

npx -y wasm-pack build crates/mediconnect-core \
  --target web \
  --release \
  --out-dir ../../src/wasm \
  --out-name mediconnect_core

# wasm-pack emits a package.json/.gitignore we do not need in src/wasm.
rm -f src/wasm/package.json src/wasm/.gitignore src/wasm/*.d.ts
echo "WASM core built into src/wasm/"
ls -la src/wasm/
