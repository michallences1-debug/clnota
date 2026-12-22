#!/bin/bash
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")" || exit 1
node setup.mjs && open "$HOME/.clnota/spojenie/Dennik.html"
