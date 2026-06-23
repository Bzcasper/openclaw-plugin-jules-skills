/**
 * External Service Integrations
 *
 * Connects Jules sessions to external platforms beyond GitHub:
 * - Supabase: Direct database queries, real-time subscriptions
 * - Linear: Create issues from Jules sessions
 * - Slack/Discord: Webhook notifications on session events
 * - Notion: Create pages from session summaries
 * - Trello: Create cards from session outputs
 * - Jira: Create issues from failed sessions
 */

export function createIntegrations(options = {}) {
  const {
    supabaseUrl,
    supabaseKey,
    linearApiKey,
    slackWebhookUrl,
    discordWebhookUrl,
    notionApiKey,
    notionDatabaseId,
    trelloApiKey,
    trelloBoardId,
    jiraBaseUrl,
    jiraEmail,
    jiraApiKey,
    jiraProjectKey,
  } = options;

  // ── Supabase ────────────────────────────────────────────────

  async function supabaseQuery(table, { select = '*', filter = {}, limit = 50, order = 'created_at.desc' } = {}) {
    if (!supabaseUrl || !supabaseKey) {
      return { error: 'Supabase credentials not configured. Set SUPABASE_URL and SUPABASE_KEY.' };
    }

    let url = `${supabaseUrl}/rest/v1/${table}?select=${select}&limit=${limit}&order=${order}`;
    for (const [key, value] of Object.entries(filter)) {
      if (value !== undefined && value !== null) {
        url += `&${key}=eq.${encodeURIComponent(value)}`;
      }
    }

    const response = await fetch(url, {
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      return { error: `Supabase error ${response.status}: ${await response.text()}` };
    }

    return { data: await response.json() };
  }

  async function supabaseInsert(table, records) {
    if (!supabaseUrl || !supabaseKey) {
      return { error: 'Supabase credentials not configured.' };
    }

    const response = await fetch(`${supabaseUrl}/rest/v1/${table}`, {
      method: 'POST',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
      },
      body: JSON.stringify(records),
    });

    if (!response.ok) {
      return { error: `Supabase insert error ${response.status}: ${await response.text()}` };
    }

    return { data: await response.json() };
  }

  async function supabaseRpc(functionName, params = {}) {
    if (!supabaseUrl || !supabaseKey) {
      return { error: 'Supabase credentials not configured.' };
    }

    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
      method: 'POST',
      headers: {
        'apikey': supabaseKey,
        'Authorization': `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      return { error: `Supabase RPC error ${response.status}: ${await response.text()}` };
    }

    return { data: await response.json() };
  }

  // ── Linear ──────────────────────────────────────────────────

  async function linearCreateIssue({ title, description, teamId, assigneeId, priority = 2, labelIds = [] }) {
    if (!linearApiKey) {
      return { error: 'LINEAR_API_KEY not configured.' };
    }

    const mutation = `mutation IssueCreate($input: IssueCreateInput!) {
      issueCreate(input: $input) {
        success
        issue { id identifier url title state { name } }
      }
    }`;

    const response = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        'Authorization': linearApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: mutation,
        variables: {
          input: {
            title,
            description,
            teamId,
            assigneeId,
            priority,
            labelIds,
          },
        },
      }),
    });

    const result = await response.json();
    if (result.errors) {
      return { error: result.errors[0].message };
    }

    return { data: result.data?.issueCreate?.issue };
  }

  async function linearListTeams() {
    if (!linearApiKey) return { error: 'LINEAR_API_KEY not configured.' };

    const query = `{ teams { nodes { id name key } } }`;
    const response = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      headers: { 'Authorization': linearApiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });

    const result = await response.json();
    return { data: result.data?.teams?.nodes || [] };
  }

  // ── Slack ───────────────────────────────────────────────────

  async function slackNotify({ text, blocks = [], channel }) {
    const url = slackWebhookUrl;
    if (!url) return { error: 'SLACK_WEBHOOK_URL not configured.' };

    const payload = { text };
    if (blocks.length > 0) payload.blocks = blocks;
    if (channel) payload.channel = channel;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { error: `Slack error ${response.status}: ${await response.text()}` };
    }

    return { data: { sent: true } };
  }

  async function slackSessionNotification(session, { event = 'created' } = {}) {
    const stateEmoji = {
      COMPLETED: ':white_check_mark:',
      FAILED: ':x:',
      QUEUED: ':clock1:',
      IN_PROGRESS: ':gear:',
      PLANNING: ':brain:',
    };

    const emoji = stateEmoji[session.state] || ':question:';
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: `${emoji} Jules Session ${event}` },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*State:*\n${session.state}` },
          { type: 'mrkdwn', text: `*ID:*\n\`${session.name || session.id}\`` },
        ],
      },
    ];

    if (session.title) {
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', text: `*Title:* ${session.title}` },
      });
    }

    if (session.outputs?.[0]?.pullRequest?.url) {
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', text: `*PR:* <${session.outputs[0].pullRequest.url}|View Pull Request>` },
      });
    }

    return slackNotify({
      text: `Jules session ${event}: ${session.state} — ${session.title || session.name || session.id}`,
      blocks,
    });
  }

  // ── Discord ─────────────────────────────────────────────────

  async function discordNotify({ content, embeds = [] }) {
    const url = discordWebhookUrl;
    if (!url) return { error: 'DISCORD_WEBHOOK_URL not configured.' };

    const payload = { content };
    if (embeds.length > 0) payload.embeds = embeds;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { error: `Discord error ${response.status}: ${await response.text()}` };
    }

    return { data: { sent: true } };
  }

  async function discordSessionNotification(session, { event = 'created' } = {}) {
    const colorMap = {
      COMPLETED: 0x2ecc71,
      FAILED: 0xe74c3c,
      QUEUED: 0xf39c12,
      IN_PROGRESS: 0x3498db,
      PLANNING: 0x9b59b6,
    };

    return discordNotify({
      content: `Jules session ${event}`,
      embeds: [{
        title: session.title || 'Jules Session',
        description: `State: **${session.state}**`,
        color: colorMap[session.state] || 0x95a5a6,
        fields: [
          { name: 'ID', value: `\`${session.name || session.id}\``, inline: true },
          { name: 'State', value: session.state, inline: true },
        ],
        ...(session.outputs?.[0]?.pullRequest?.url ? {
          url: session.outputs[0].pullRequest.url,
        } : {}),
        timestamp: new Date().toISOString(),
      }],
    });
  }

  // ── Notion ──────────────────────────────────────────────────

  async function notionCreatePage({ title, content, databaseId }) {
    if (!notionApiKey) return { error: 'NOTION_API_KEY not configured.' };

    const dbId = databaseId || notionDatabaseId;
    if (!dbId) return { error: 'Notion database ID required.' };

    const response = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${notionApiKey}`,
        'Content-Type': 'application/json',
        'Notion-Version': '2022-06-28',
      },
      body: JSON.stringify({
        parent: { database_id: dbId },
        properties: {
          Name: { title: [{ text: { content: title } }] },
        },
        children: content ? [{
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content } }] },
        }] : [],
      }),
    });

    if (!response.ok) {
      return { error: `Notion error ${response.status}: ${await response.text()}` };
    }

    return { data: await response.json() };
  }

  // ── Trello ──────────────────────────────────────────────────

  async function trelloCreateCard({ name, desc, listId }) {
    if (!trelloApiKey) return { error: 'TRELLO_API_KEY not configured.' };
    if (!trelloBoardId) return { error: 'TRELLO_BOARD_ID not configured.' };

    // Get lists on the board to find target list
    const listsUrl = `https://api.trello.com/1/boards/${trelloBoardId}/lists?key=${trelloApiKey}`;
    const listsRes = await fetch(listsUrl);
    if (!listsRes.ok) return { error: `Trello error ${listsRes.status}` };
    const lists = await listsRes.json();

    const targetList = listId || lists[0]?.id;
    if (!targetList) return { error: 'No lists found on board.' };

    const response = await fetch(`https://api.trello.com/1/cards?key=${trelloApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, desc, idList: targetList }),
    });

    if (!response.ok) return { error: `Trello error ${response.status}` };
    return { data: await response.json() };
  }

  // ── Jira ────────────────────────────────────────────────────

  async function jiraCreateIssue({ summary, description, issueType = 'Task', priority = 'Medium' }) {
    if (!jiraBaseUrl || !jiraEmail || !jiraApiKey || !jiraProjectKey) {
      return { error: 'Jira credentials not configured. Set JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_KEY, JIRA_PROJECT_KEY.' };
    }

    const auth = Buffer.from(`${jiraEmail}:${jiraApiKey}`).toString('base64');

    const response = await fetch(`${jiraBaseUrl}/rest/api/3/issue`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          project: { key: jiraProjectKey },
          summary,
          description: {
            type: 'doc',
            version: 1,
            content: [{
              type: 'paragraph',
              content: [{ type: 'text', text: { content: description || '' } }],
            }],
          },
          issuetype: { name: issueType },
          priority: { name: priority },
        },
      }),
    });

    if (!response.ok) {
      return { error: `Jira error ${response.status}: ${await response.text()}` };
    }

    return { data: await response.json() };
  }

  // ── Session Event Dispatcher ─────────────────────────────────

  async function notifySessionEvent(session, event = 'created') {
    const results = {};

    if (slackWebhookUrl) {
      results.slack = await slackSessionNotification(session, { event });
    }
    if (discordWebhookUrl) {
      results.discord = await discordSessionNotification(session, { event });
    }

    return results;
  }

  return {
    // Supabase
    supabaseQuery,
    supabaseInsert,
    supabaseRpc,
    // Linear
    linearCreateIssue,
    linearListTeams,
    // Slack
    slackNotify,
    slackSessionNotification,
    // Discord
    discordNotify,
    discordSessionNotification,
    // Notion
    notionCreatePage,
    // Trello
    trelloCreateCard,
    // Jira
    jiraCreateIssue,
    // Dispatcher
    notifySessionEvent,
  };
}
