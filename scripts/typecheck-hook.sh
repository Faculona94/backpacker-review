#!/usr/bin/env bash
# PostToolUse hook: runs the typecheck and prints only TypeScript errors.
# Exit 2 sends the errors back to Claude; silent when clean.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -d node_modules ] || exit 0
errors=$(npm run --silent typecheck 2>&1 | grep -E "error TS[0-9]+" )
if [ -n "$errors" ]; then
  echo "$errors" >&2
  exit 2
fi
exit 0
