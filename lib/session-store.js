/**
 * Session Store
 * 
 * Persists Jules session data to Supabase and optionally Mem0 for memory.
 */

export function createSessionStore(options = {}) {
  const { supabaseUrl, supabaseKey, mem0ApiKey } = options;

  async function supabaseRequest(table, method = 'GET', body = null) {
    if (!supabaseUrl || !supabaseKey) return null;

    const url = `${supabaseUrl}/rest/v1/${table}`;
    const headers = {
      'apikey': supabaseKey,
      'Authorization': `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      'Prefer': method === 'POST' ? 'return=representation' : undefined
    };

    const config = { method, headers: Object.fromEntries(Object.entries(headers).filter(([_, v]) => v)) };
    if (body) config.body = JSON.stringify(body);

    const response = await fetch(url, config);
    if (!response.ok) {
      console.error(`Supabase error: ${response.status}`);
      return null;
    }
    return response.json();
  }

  return {
    async persistSession(session) {
      if (!supabaseUrl) return;

      const record = {
        session_id: session.id,
        source_id: session.sourceId,
        status: session.status,
        prompt: session.prompt,
        base_branch: session.baseBranch,
        pr_url: session.prUrl,
        created_at: session.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
        metadata: session
      };

      await supabaseRequest('jules_sessions', 'POST', record);
    },

    async writeMemory(data) {
      if (!mem0ApiKey) return;

      try {
        await fetch('https://api.mem0.ai/v1/memories/', {
          method: 'POST',
          headers: {
            'Authorization': `Token ${mem0ApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            messages: [{ role: 'user', content: JSON.stringify(data) }],
            agent_id: 'openclaw-jules',
            run_id: data.sessionId
          })
        });
      } catch (err) {
        console.error('Mem0 write error:', err.message);
      }
    },

    async query(filter, limit = 50) {
      if (!supabaseUrl) return [];

      let path = `jules_sessions?limit=${limit}&order=created_at.desc`;
      if (filter) {
        path += `&or=(status.eq.${filter},prompt.ilike.*${filter}*)`;
      }

      const data = await supabaseRequest(path);
      return data || [];
    }
  };
}
