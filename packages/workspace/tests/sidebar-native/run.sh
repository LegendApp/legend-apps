#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../../.." && pwd)
native="$root/node_modules/@legendapp/spark/vendor/node_modules/@legendapp/spark-ui/macos"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
clang++ -fobjc-arc -fblocks -std=c++20 -framework AppKit \
  -I "$here/headers/React-Core" -I "$here/headers/ReactCommon" -I "$native" \
  "$native/sidebar/RNSidebar.mm" "$here/sidebar.mm" -o "$out/sidebar"
"$out/sidebar"
