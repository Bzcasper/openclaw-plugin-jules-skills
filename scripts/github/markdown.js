/**
 * Issue Markdown Formatter
 * 
 * Converts GitHub issue objects to structured markdown.
 */

export function formatIssue(issue) {
  const labels = (issue.labels || []).map(l => l.name).join(', ');
  const reactions = [];
  if (issue.reactions['+1']) reactions.push(`👍${issue.reactions['+1']}`);
  if (issue.reactions['-1']) reactions.push(`👎${issue.reactions['-1']}`);
  if (issue.reactions.heart) reactions.push(`❤️${issue.reactions.heart}`);

  return `### Issue #${issue.number}: ${issue.title}

**Author:** ${issue.user.login}
**Labels:** ${labels}
**Created:** ${issue.created_at}
**Reactions:** ${reactions.join(' ') || 'none'}

${issue.body || 'No description provided.'}
`;
}

export function formatIssueList(issues) {
  return issues.map(formatIssue).join('\n---\n\n');
}
