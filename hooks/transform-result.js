/**
 * Transform result hook
 * 
 * Reshapes raw Jules API JSON into readable markdown before
 * the agent sees the tool result.
 */

export default async function transformResultHook(context) {
  const { toolName, result } = context;
  
  if (!toolName?.startsWith('jules_')) return context;

  if (result?.sessions) {
    result._formatted = result.sessions.map(s => 
      `**${s.name}** — ${s.state}\n  ${s.prompt?.substring(0, 100)}`
    ).join('\n\n');
  } else if (result?.activities) {
    result._formatted = result.activities.map(a =>
      `[${a.type}] ${a.content?.substring(0, 200)}`
    ).join('\n');
  } else if (result?.sources) {
    result._formatted = result.sources.map(s =>
      `- **${s.id}**: ${s.name} (${s.url})`
    ).join('\n');
  } else if (result?.phases) {
    result._formatted = result.phases.map(p =>
      `- ${p.name}: ${p.status}${p.count ? ` (${p.count} items)` : ''}`
    ).join('\n');
  }

  return context;
}
