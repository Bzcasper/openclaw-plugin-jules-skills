# Troubleshooting

## Common Issues

### "Unable to parse git remote URL"

The fleet scripts need a valid GitHub remote to determine the repository owner and name.

**Fix:** Ensure the repo has a GitHub remote:
```bash
git remote get-url origin
# Should output: https://github.com/owner/repo.git or git@github.com:owner/repo.git
```

### Ownership conflict errors

Two tasks claim the same file. This prevents merge conflicts when parallel PRs land.

**Fix:** Merge the conflicting tasks into one, or adjust the task plan to avoid the file overlap.

### CI timeout during merge

The `fleet-merge.js` script waits for CI checks to pass before merging. Default timeout is 10 minutes.

**Fix:** Increase `maxWaitMs` in `fleet-merge.js`:
```javascript
const results = await mergeFleetPRs(owner, repo, sessionIds, {
  maxWaitMs: 1200000  // 20 minutes
});
```

### JULES_API_KEY not set

The plugin requires a Jules API key to create sessions.

**Fix:** Set the environment variable:
```bash
export JULES_API_KEY=your-key-here
```

### GITHUB_TOKEN required for issue fetching

The fleet analyze script needs a GitHub token to fetch issues.

**Fix:** Set the environment variable:
```bash
export GITHUB_TOKEN=ghp_your_token_here
```

### Supabase connection issues

If persistence fails, sessions still work but won't be cached locally.

**Fix:** Verify your Supabase credentials:
```bash
node scripts/test-connection.js
```

### Mem0 write errors

Non-critical. Memory writes are optional and won't block the pipeline.

**Fix:** Set `MEM0_API_KEY` if you want memory persistence, or ignore the warnings.
