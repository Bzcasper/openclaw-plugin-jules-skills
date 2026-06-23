---
name: jules-dispatch
description: Dispatch Jules agents to work on GitHub issues
allowed-tools:
  - "jules_list_sources"
  - "jules_create_session"
  - "jules_batch_sessions"
  - "jules_automate_github_issues"
---

# Jules Dispatch

Dispatch Jules coding agents to work on GitHub issues.

1. First run `jules_list_sources` to find available repositories
2. Ask the user which repo and issues to target
3. Use `jules_automate_github_issues` for the full pipeline, or `jules_batch_sessions` for custom task lists
