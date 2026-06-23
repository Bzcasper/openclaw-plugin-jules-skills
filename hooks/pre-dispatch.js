/**
 * Pre-dispatch hook
 * 
 * Detects Jules-related intent in agent turns and injects
 * context about active sessions.
 */

export default async function preDispatchHook(context) {
  const { agentTurn, messages } = context;
  const lastMessage = messages?.[messages.length - 1];
  
  if (!lastMessage?.content) return context;

  const content = lastMessage.content;
  const julesPattern = /jules|fleet|parallel.*agent|issue.*triage/i;
  
  if (!julesPattern.test(content)) return context;

  // Fetch active sessions for context
  try {
    const apiKey = process.env.JULES_API_KEY;
    if (!apiKey) return context;

    const response = await fetch(
      `https://jules.googleapis.com/v1alpha/sessions?pageSize=5`,
      { headers: { 'x-goog-api-key': apiKey } }
    );

    if (response.ok) {
      const data = await response.json();
      const sessions = data.sessions || [];
      
      if (sessions.length > 0) {
        context.systemContext = context.systemContext || '';
        context.systemContext += `\n\n[Active Jules Sessions]\n${sessions.map(s => 
          `- ${s.name}: ${s.state} — ${s.prompt?.substring(0, 80)}`
        ).join('\n')}`;
      }
    }
  } catch (err) {
    // Non-critical — continue without context injection
  }

  return context;
}
