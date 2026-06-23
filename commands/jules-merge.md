---
name: jules-merge
description: Check and merge Jules-generated pull requests
allowed-tools:
  - "jules_list_sessions"
  - "jules_get_session"
  - "Bash"
---

# Jules Merge

Review and merge pull requests created by Jules agents.

1. Run `jules_list_sessions` filtered to completed sessions
2. For each session with a PR, check the PR status using `gh pr checks <pr-url>`
3. If CI passes, merge using `gh pr merge <pr-url> --squash`
4. Report results to the user

If the user provides a specific session ID, check that session's PR directly.
