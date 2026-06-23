/**
 * Post-tool hook
 * 
 * Dual-writes completed sessions to Supabase + Mem0 for persistence
 * and future context retrieval.
 */

export default async function postToolHook(context) {
  const { toolName, result } = context;
  
  if (toolName !== 'jules_get_session' || !result) return context;

  if (result.state === 'COMPLETED' || result.state === 'FAILED') {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_KEY;
    const mem0ApiKey = process.env.MEM0_API_KEY;

    // Write to Supabase
    if (supabaseUrl && supabaseKey) {
      try {
        await fetch(`${supabaseUrl}/rest/v1/jules_sessions`, {
          method: 'POST',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'resolution=merge-duplicates'
          },
          body: JSON.stringify({
            session_id: result.id,
            status: result.status,
            prompt: result.prompt,
            pr_url: result.prUrl,
            updated_at: new Date().toISOString(),
            metadata: result
          })
        });
      } catch (err) {
        console.error('Supabase persist error:', err.message);
      }
    }

    // Write to Mem0
    if (mem0ApiKey) {
      try {
        await fetch('https://api.mem0.ai/v1/memories/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${mem0ApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messages: [{
              role: 'user',
              content: `Jules session ${result.id} ${result.status}: ${result.summary || result.prompt?.substring(0, 200)}`
            }],
            agent_id: 'openclaw-jules',
            run_id: result.id
          })
        });
      } catch (err) {
        console.error('Mem0 write error:', err.message);
      }
    }
  }

  return context;
}
