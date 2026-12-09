#!/usr/bin/env bash
# =============================================================================
# EH3D-STUDIO - test.sh
# Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
# GPL-3.0-or-later - see LICENSE
# =============================================================================
# EH3D-STUDIO test launcher: the tests, shown in a live panel; the version is never changed. GPL-3.0-or-later.
# PRETTY_RUN_BEGIN
if [ -z "${PRETTY_RUN:-}" ] && [ -f "$(dirname "$0")/tools/pretty_run.py" ] && command -v python3 >/dev/null 2>&1; then
    NOPAUSE=1 PRETTY_RUN=1 exec python3 "$(dirname "$0")/tools/pretty_run.py" --wrap --mode "${PRETTY_MODE:-test}" -- bash "$0" "$@"
fi
# PRETTY_RUN_END
# Without the pretty runner (no python3) the window still waits before it closes; NOPAUSE=1 skips the wait.
if [ -z "${NOPAUSE:-}" ] && [ -t 0 ]; then trap 'printf "\nPress Enter to close..."; read -r _' EXIT; fi
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm ci
npm run typecheck && npm run lint && npm test
