#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$HOME/.local/bin:$PATH"

SRC="/mnt/c/Users/Administrator/Desktop/Maybee"
DST="$HOME/maybee-build"
mkdir -p "$DST/target/deploy" "$DST/keys"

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
