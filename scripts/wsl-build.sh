#!/usr/bin/env bash
# Builds the Anchor program inside WSL (native filesystem is much faster than
# /mnt/c for cargo) and copies the IDL and TypeScript types back to the app.
# Usage (from Windows): wsl.exe -d Ubuntu -- bash -l /mnt/c/Users/Administrator/Desktop/Maybee/scripts/wsl-build.sh [anchor build args]
set -euo pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$HOME/.local/bin:$PATH"

SRC="/mnt/c/Users/Administrator/Desktop/Maybee"
DST="$HOME/maybee-build"
mkdir -p "$DST/target/deploy" "$DST/keys"

# Sync the Anchor workspace (not the web app).
files=(Anchor.toml Cargo.toml rust-toolchain.toml programs)
[ -f "$SRC/Cargo.lock" ] && files+=(Cargo.lock)
rm -rf "$DST/programs"
tar -C "$SRC" -cf - "${files[@]}" | tar -C "$DST" -xf -
[ -f "$DST/Cargo.lock" ] || cp "$HOME/maybee_tmpl/Cargo.lock" "$DST/Cargo.lock"
cp "$SRC/keys/program-keypair.json" "$DST/target/deploy/maybee-keypair.json"
cp "$SRC/keys/deployer.json" "$DST/keys/deployer.json"

cd "$DST"
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-6}"
NO_DNA=1 anchor build "$@"

mkdir -p "$SRC/app/src/lib/maybee/idl"
cp target/idl/maybee.json "$SRC/app/src/lib/maybee/idl/maybee.json"
cp target/types/maybee.ts "$SRC/app/src/lib/maybee/idl/maybee.ts"
cp Cargo.lock "$SRC/Cargo.lock"
ls -la target/deploy/
echo "BUILD_DONE"
