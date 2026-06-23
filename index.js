/**
 * openclaw-plugin-jules-skills
 * 
 * OpenClaw plugin that integrates Jules coding agents for automated
 * GitHub issue triage and parallel resolution.
 * 
 * Uses the official Jules v1alpha REST API with X-Goog-Api-Key auth.
 * Ref: https://jules.google/docs/api/reference/
 */

      // ── Session Cleanup / GC ──────────────────────────────
      {
        name: 'jules_gc_cleanup',
        description: 'Run session garbage collection (delete old, archive, clean stale, deduplicate)',
        parameters: {
          type: 'object',
          properties: {
            maxAgeDays: { type: 'number', default: 30 },
            archiveBeforeDelete: { type: 'boolean', default: true },
            staleThresholdMinutes: { type: 'number', default: 60 },
            dryRun: { type: 'boolean', default: false },
          }
        },
        handler: async (params) => {
          return gc.runCleanup(params);
        }
      },
      {
        name: 'jules_gc_stats',
        description: 'Get current session cleanup statistics (ages, states, counts)',
        handler: async () => {
          return gc.getStats();
        }
      },
      {
        name: 'jules_tag_session',
        description: 'Add a tag to a session for organization',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to add' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.tagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_untag_session',
        description: 'Remove a tag from a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to remove' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.untagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_get_session_tags',
        description: 'Get all tags associated with a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return { tags: gc.getSessionTags(params.sessionId) };
        }
      },
      {
        name: 'jules_find_sessions_by_tag',
        description: 'Find sessions that have a specific tag',
        parameters: {
          type: 'object',
          properties: {
            tag: { type: 'string', description: 'Tag to search for' },
          },
          required: ['tag']
        },
        handler: async (params) => {
          return { sessionIds: gc.findByTag(params.tag) };
        }
      },
      {
        name: 'jules_get_all_tags',
        description: 'Get a list of all tags in use and their counts',
        handler: async () => {
          return { tagCounts: gc.getAllTags() };
        }
      },

      // ── Integrations ───────────────────────────────────────────
      // Supabase direct query
      {
        name: 'jules_supabase_query',
        description: 'Query Supabase tables directly',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string', description: 'Table name' },
            select: { type: 'string', description: 'Columns to select (e.g., '*', 'id,name')' },
            filter: { type: 'object', description: 'Filter criteria (e.g., { status: 'completed' })' },
            limit: { type: 'number', default: 50 },
            order: { type: 'string', default: 'created_at.desc' },
          },
          required: ['table']
        },
        handler: async (params) => {
          return integrations.supabaseQuery(params.table, params);
        }
      },
      // Linear: Create Issue
      {
        name: 'jules_linear_create_issue',
        description: 'Create an issue in Linear',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            teamId: { type: 'string' },
            assigneeId: { type: 'string' },
            priority: { type: 'number', default: 2 },
            labelIds: { type: 'array', items: { type: 'string' } },
          },
          required: ['title']
        },
        handler: async (params) => {
          return integrations.linearCreateIssue(params);
        }
      },
      // Slack Notification
      {
        name: 'jules_slack_notify',
        description: 'Send a notification to Slack',
        parameters: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'Message text' },
            blocks: { type: 'array', items: { type: 'object' }, description: 'Slack message blocks' },
            channel: { type: 'string', description: 'Channel to send to' },
          },
          required: ['text']
        },
        handler: async (params) => {
          return integrations.slackNotify(params);
        }
      },
      // Discord Notification
      {
        name: 'jules_discord_notify',
        description: 'Send a notification to Discord',
        parameters: {
          type: 'object',
          properties: {
            content: { type: 'string', description: 'Message content' },
            embeds: { type: 'array', items: { type: 'object' }, description: 'Discord embeds' },
          },
          required: ['content']
        },
        handler: async (params) => {
          return integrations.discordNotify(params);
        }
      },
      // Notion: Create Page
      {
        name: 'jules_notion_create_page',
        description: 'Create a page in Notion',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            content: { type: 'string' },
            databaseId: { type: 'string', description: 'Target database ID' },
          },
          required: ['title', 'content']
        },
        handler: async (params) => {
          return integrations.notionCreatePage(params);
        }
      },
      // Trello: Create Card
      {
        name: 'jules_trello_create_card',
        description: 'Create a card in Trello',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            desc: { type: 'string' },
            listId: { type: 'string', description: 'Target list ID (defaults to first list)' },
          },
          required: ['name']
        },
        handler: async (params) => {
          return integrations.trelloCreateCard(params);
        }
      },
      // Jira: Create Issue
      {
        name: 'jules_jira_create_issue',
        description: 'Create an issue in Jira',
        parameters: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            description: { type: 'string' },
            issueType: { type: 'string', default: 'Task' },
            priority: { type: 'string', default: 'Medium' },
          },
          required: ['summary']
        },
        handler: async (params) => {
          return integrations.jiraCreateIssue(params);
        }
      },

      // ── Session Cleanup / GC ──────────────────────────────
      {
        name: 'jules_gc_cleanup',
        description: 'Run session garbage collection (delete old, archive, clean stale, deduplicate)',
        parameters: {
          type: 'object',
          properties: {
            maxAgeDays: { type: 'number', default: 30 },
            archiveBeforeDelete: { type: 'boolean', default: true },
            staleThresholdMinutes: { type: 'number', default: 60 },
            dryRun: { type: 'boolean', default: false },
          }
        },
        handler: async (params) => {
          return gc.runCleanup(params);
        }
      },
      {
        name: 'jules_gc_stats',
        description: 'Get current session cleanup statistics (ages, states, counts)',
        handler: async () => {
          return gc.getStats();
        }
      },
      {
        name: 'jules_tag_session',
        description: 'Add a tag to a session for organization',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to add' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.tagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_untag_session',
        description: 'Remove a tag from a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to remove' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.untagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_get_session_tags',
        description: 'Get all tags associated with a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return { tags: gc.getSessionTags(params.sessionId) };
        }
      },
      {
        name: 'jules_find_sessions_by_tag',
        description: 'Find sessions that have a specific tag',
        parameters: {
          type: 'object',
          properties: {
            tag: { type: 'string', description: 'Tag to search for' },
          },
          required: ['tag']
        },
        handler: async (params) => {
          return { sessionIds: gc.findByTag(params.tag) };
        }
      },
      {
        name: 'jules_get_all_tags',
        description: 'Get a list of all tags in use and their counts',
        handler: async () => {
          return { tagCounts: gc.getAllTags() };
        }
      },

      // ── Integrations ───────────────────────────────────────────
      // Supabase direct query
      {
        name: 'jules_supabase_query',
        description: 'Query Supabase tables directly',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string', description: 'Table name' },
            select: { type: 'string', description: 'Columns to select (e.g., '*', 'id,name')' },
            filter: { type: 'object', description: 'Filter criteria (e.g., { status: 'completed' })' },
            limit: { type: 'number', default: 50 },
            order: { type: 'string', default: 'created_at.desc' },
          },
          required: ['table']
        },
        handler: async (params) => {
          return integrations.supabaseQuery(params.table, params);
        }
      },
      // Linear: Create Issue
      {
        name: 'jules_linear_create_issue',
        description: 'Create an issue in Linear',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            teamId: { type: 'string' },
            assigneeId: { type: 'string' },
            priority: { type: 'number', default: 2 },
            labelIds: { type: 'array', items: { type: 'string' } },
          },
          required: ['title']
        },
        handler: async (params) => {
          return integrations.linearCreateIssue(params);
        }
      },
      // Slack Notification
      {
        name: 'jules_slack_notify',
        description: 'Send a notification to Slack',
        parameters: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'Message text' },
            blocks: { type: 'array', items: { type: 'object' }, description: 'Slack message blocks' },
            channel: { type: 'string', description: 'Channel to send to' },
          },
          required: ['text']
        },
        handler: async (params) => {
          return integrations.slackNotify(params);
        }
      },
      // Discord Notification
      {
        name: 'jules_discord_notify',
        description: 'Send a notification to Discord',
        parameters: {
          type: 'object',
          properties: {
            content: { type: 'string', description: 'Message content' },
            embeds: { type: 'array', items: { type: 'object' }, description: 'Discord embeds' },
          },
          required: ['content']
        },
        handler: async (params) => {
          return integrations.discordNotify(params);
        }
      },
      // Notion: Create Page
      {
        name: 'jules_notion_create_page',
        description: 'Create a page in Notion',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            content: { type: 'string' },
            databaseId: { type: 'string', description: 'Target database ID' },
          },
          required: ['title', 'content']
        },
        handler: async (params) => {
          return integrations.notionCreatePage(params);
        }
      },
      // Trello: Create Card
      {
        name: 'jules_trello_create_card',
        description: 'Create a card in Trello',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            desc: { type: 'string' },
            listId: { type: 'string', description: 'Target list ID (defaults to first list)' },
          },
          required: ['name']
        },
        handler: async (params) => {
          return integrations.trelloCreateCard(params);
        }
      },
      // Jira: Create Issue
      {
        name: 'jules_jira_create_issue',
        description: 'Create an issue in Jira',
        parameters: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            description: { type: 'string' },
            issueType: { type: 'string', default: 'Task' },
            priority: { type: 'string', default: 'Medium' },
          },
          required: ['summary']
        },
        handler: async (params) => {
          return integrations.jiraCreateIssue(params);
        }

        }
      },

      // ── Session Cleanup / GC ──────────────────────────────
      {
        name: 'jules_gc_cleanup',
        description: 'Run session garbage collection (delete old, archive, clean stale, deduplicate)',
        parameters: {
          type: 'object',
          properties: {
            maxAgeDays: { type: 'number', default: 30 },
            archiveBeforeDelete: { type: 'boolean', default: true },
            staleThresholdMinutes: { type: 'number', default: 60 },
            dryRun: { type: 'boolean', default: false },
          }
        },
        handler: async (params) => {
          return gc.runCleanup(params);
        }
      },
      {
        name: 'jules_gc_stats',
        description: 'Get current session cleanup statistics (ages, states, counts)',
        handler: async () => {
          return gc.getStats();
        }
      },
      {
        name: 'jules_tag_session',
        description: 'Add a tag to a session for organization',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to add' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.tagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_untag_session',
        description: 'Remove a tag from a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            tag: { type: 'string', description: 'Tag to remove' },
          },
          required: ['sessionId', 'tag']
        },
        handler: async (params) => {
          return gc.untagSession(params.sessionId, params.tag);
        }
      },
      {
        name: 'jules_get_session_tags',
        description: 'Get all tags associated with a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return { tags: gc.getSessionTags(params.sessionId) };
        }
      },
      {
        name: 'jules_find_sessions_by_tag',
        description: 'Find sessions that have a specific tag',
        parameters: {
          type: 'object',
          properties: {
            tag: { type: 'string', description: 'Tag to search for' },
          },
          required: ['tag']
        },
        handler: async (params) => {
          return { sessionIds: gc.findByTag(params.tag) };
        }
      },
      {
        name: 'jules_get_all_tags',
        description: 'Get a list of all tags in use and their counts',
        handler: async () => {
          return { tagCounts: gc.getAllTags() };
        }
      },

      // ── Integrations ───────────────────────────────────────────
      // Supabase direct query
      {
        name: 'jules_supabase_query',
        description: 'Query Supabase tables directly',
        parameters: {
          type: 'object',
          properties: {
            table: { type: 'string', description: 'Table name' },
            select: { type: 'string', description: 'Columns to select (e.g., '*', 'id,name')' },
            filter: { type: 'object', description: 'Filter criteria (e.g., { status: 'completed' })' },
            limit: { type: 'number', default: 50 },
            order: { type: 'string', default: 'created_at.desc' },
          },
          required: ['table']
        },
        handler: async (params) => {
          return integrations.supabaseQuery(params.table, params);
        }
      },
      // Linear: Create Issue
      {
        name: 'jules_linear_create_issue',
        description: 'Create an issue in Linear',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            teamId: { type: 'string' },
            assigneeId: { type: 'string' },
            priority: { type: 'number', default: 2 },
            labelIds: { type: 'array', items: { type: 'string' } },
          },
          required: ['title']
        },
        handler: async (params) => {
          return integrations.linearCreateIssue(params);
        }
      },
      // Slack Notification
      {
        name: 'jules_slack_notify',
        description: 'Send a notification to Slack',
        parameters: {
          type: 'object',
          properties: {
            text: { type: 'string', description: 'Message text' },
            blocks: { type: 'array', items: { type: 'object' }, description: 'Slack message blocks' },
            channel: { type: 'string', description: 'Channel to send to' },
          },
          required: ['text']
        },
        handler: async (params) => {
          return integrations.slackNotify(params);
        }
      },
      // Discord Notification
      {
        name: 'jules_discord_notify',
        description: 'Send a notification to Discord',
        parameters: {
          type: 'object',
          properties: {
            content: { type: 'string', description: 'Message content' },
            embeds: { type: 'array', items: { type: 'object' }, description: 'Discord embeds' },
          },
          required: ['content']
        },
        handler: async (params) => {
          return integrations.discordNotify(params);
        }
      },
      // Notion: Create Page
      {
        name: 'jules_notion_create_page',
        description: 'Create a page in Notion',
        parameters: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            content: { type: 'string' },
            databaseId: { type: 'string', description: 'Target database ID' },
          },
          required: ['title', 'content']
        },
        handler: async (params) => {
          return integrations.notionCreatePage(params);
        }
      },
      // Trello: Create Card
      {
        name: 'jules_trello_create_card',
        description: 'Create a card in Trello',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            desc: { type: 'string' },
            listId: { type: 'string', description: 'Target list ID (defaults to first list)' },
          },
          required: ['name']
        },
        handler: async (params) => {
          return integrations.trelloCreateCard(params);
        }
      },
      // Jira: Create Issue
      {
        name: 'jules_jira_create_issue',
        description: 'Create an issue in Jira',
        parameters: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            description: { type: 'string' },
            issueType: { type: 'string', default: 'Task' },
            priority: { type: 'string', default: 'Medium' },
          },
          required: ['summary']
        },
        handler: async (params) => {
          return integrations.jiraCreateIssue(params);
        }
      },

      // ── Health Checker ───────────────────────────────────────
      {
        name: 'jules_health_check',
        description: 'Run comprehensive diagnostics on the Jules plugin setup',
        handler: async () => {
          return healthChecker.runHealthCheck();
        }
      },
      {
        name: 'jules_quick_health_check',
        description: 'Perform a quick check of Jules API connectivity',
        handler: async () => {
          return healthChecker.quickCheck();
        }
      },
    ],

    hooks: [
      {
        event: 'pre_gateway_dispatch',
        handler: async (context) => {
          const { agentTurn, messages } = context;
          const lastMessage = messages?.[messages.length - 1];
          if (!lastMessage?.content) return context;

          const content = lastMessage.content;
          const julesPattern = /jules|fleet|parallel.*agent|issue.*triage/i;
          if (!julesPattern.test(content)) return context;

          try {
            const sessions = await jules.listSessions({ pageSize: 5 });
            const running = (sessions.sessions || []).filter(s =>
              ['QUEUED', 'PLANNING', 'IN_PROGRESS', 'AWAITING_PLAN_APPROVAL', 'AWAITING_USER_FEEDBACK'].includes(s.state)
            );

            if (running.length > 0) {
              context.systemContext = context.systemContext || '';
              context.systemContext += `\n\n[Active Jules Sessions]\n${running.map(s =>
                `- ${s.id}: ${s.state} — ${s.title || s.prompt?.substring(0, 80)}`
              ).join('\n')}`;
            }
          } catch {}
          return context;
        }
      },
      {
        event: 'transform_tool_result',
        handler: async (context) => {
          const { toolName, result } = context;
          if (!toolName?.startsWith('jules_')) return context;

          if (result?.sessions) {
            result._formatted = result.sessions.map(s =>
              `**${s.id}** — ${s.state || s.status}\n  ${s.title || s.prompt?.substring(0, 100)}`
            ).join('\n\n');
          } else if (result?.activities) {
            result._formatted = result.activities.map(a =>
              `[${a.originator}] ${a.description || a.type} — ${(a.artifacts || []).length} artifacts`
            ).join('\n');
          } else if (result?.sources) {
            result._formatted = result.sources.map(s =>
              `- **${s.id}**: ${s.githubRepo?.owner}/${s.githubRepo?.repo} (${s.githubRepo?.isPrivate ? 'private' : 'public'})`
            ).join('\n');
          }
          return context;
        }
      },
      {
        event: 'post_tool',
        handler: async (context) => {
          const { toolName, result } = context;
          if (!toolName?.startsWith('jules_')) return context;

          // Notify integrations about session state changes
          if (toolName === 'jules_create_session' && result) {
            await integrations.notifySessionEvent(result, 'created');
          }
          if (toolName === 'jules_get_session' && result && ['COMPLETED', 'FAILED'].includes(result.state)) {
            await integrations.notifySessionEvent(result, result.state.toLowerCase());
          }

          // Persist session to store if relevant state change
          if (toolName === 'jules_get_session' && result && ['COMPLETED', 'FAILED'].includes(result.state)) {
            await store.persistSession(result);
          }

          // Write session data to Mem0 for memory/search
          if (toolName === 'jules_get_session' && result && (result.state === 'COMPLETED' || result.state === 'FAILED')) {
             await store.writeMemory({ sessionId: result.id, state: result.state, title: result.title, prompt: result.prompt, outputs: result.outputs });
          }

          return context;
        }
      }
    ],

    skills: [
      {
        name: 'automate-github-issues',
        path: 'skills/automate-github-issues/SKILL.md'
      }
    ],

    async onActivate() {
      console.log(`[${PLUGIN_ID}] Plugin activated`);
      if (!julesApiKey) {
        console.warn(`[${PLUGIN_ID}] JULES_API_KEY not set. Jules tools will fail.`);
      }
      scheduleEngine.startAll();
      const schedules = scheduleEngine.listSchedules().filter(s => s.enabled);
      if (schedules.length > 0) {
        console.log(`[${PLUGIN_ID}] Started ${schedules.length} scheduled task(s)`);
      }
      // Auto-run cleanup on activation (optional, configurable)
      // gc.runCleanup({ maxAgeDays: 7, dryRun: true });
    },

    async onDeactivate() {
      scheduleEngine.stopAll();
      console.log(`[${PLUGIN_ID}] Plugin deactivated`);
    }
  };
}


const PLUGIN_ID = 'jules-skills';

/**
 * Detect git context from current working directory.
 * Returns { repo, branch, owner, sourceId } or null if not in a git repo.
 */
function detectGitContext() {
  try {
    const cwd = process.cwd();
    const remote = execSync('git remote get-url origin 2>/dev/null', { cwd, encoding: 'utf8' }).trim();
    const branch = execSync('git branch --show-current 2>/dev/null', { cwd, encoding: 'utf8' }).trim();

    if (!remote) return null;

    // Parse owner/repo from remote URL (supports https and ssh)
    let owner, repo;
    const httpsMatch = remote.match(/github\.com[/:]([^/]+)\/([^/.]+)/);
    if (httpsMatch) {
      owner = httpsMatch[1];
      repo = httpsMatch[2];
    } else {
      const sshMatch = remote.match(/github\.com:([^/]+)\/([^/.]+)/);
      if (sshMatch) {
        owner = sshMatch[1];
        repo = sshMatch[2];
      }
    }

    if (!owner || !repo) return null;

    return {
      owner,
      repo,
      branch: branch || 'main',
      sourceId: `github/${owner}/${repo}`
    };
  } catch {
    return null;
  }
}

export default function createPlugin(options = {}) {
  const {
    julesApiKey = process.env.JULES_API_KEY,
    githubToken = process.env.GITHUB_TOKEN,
    supabaseUrl = process.env.SUPABASE_URL,
    supabaseKey = process.env.SUPABASE_KEY,
    mem0ApiKey = process.env.MEM0_API_KEY,
  } = options;

  const jules = createJulesClient({ apiKey: julesApiKey });
  const store = createSessionStore({ supabaseUrl, supabaseKey, mem0ApiKey });
  const router = createSkillRouter({ jules, store });
  const streamMonitor = createStreamMonitor({ apiKey: julesApiKey });
  const repoless = createRepolessExecutor({ apiKey: julesApiKey });
  const artifacts = createArtifactExtractor();
  const retryEngine = createRetryEngine(jules);
  const agentsMd = createAgentsMdGenerator();
  const analytics = createAnalytics();
  const mcpBridge = createMcpBridge({ port: 3333, julesApiKey });
  const cliBridge = createCliBridge({ julesApiKey });
  const templates = createPromptTemplates();
  const keyPool = getKeyPool();
  const scheduleEngine = getScheduleEngine(jules);
  const gc = createSessionGC({ julesClient: jules });
  const integrations = createIntegrations({
    supabaseUrl,
    supabaseKey,
    linearApiKey: process.env.LINEAR_API_KEY,
    slackWebhookUrl: process.env.SLACK_WEBHOOK_URL,
    discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL,
    notionApiKey: process.env.NOTION_API_KEY,
    notionDatabaseId: process.env.NOTION_DATABASE_ID,
    trelloApiKey: process.env.TRELLO_API_KEY,
    trelloBoardId: process.env.TRELLO_BOARD_ID,
    jiraBaseUrl: process.env.JIRA_BASE_URL,
    jiraEmail: process.env.JIRA_EMAIL,
    jiraApiKey: process.env.JIRA_API_KEY,
    jiraProjectKey: process.env.JIRA_PROJECT_KEY,
  });
  const healthChecker = createHealthChecker({
    julesClient: jules,
    keyPool,
    scheduleEngine,
    cliBridge,
    integrations,
  });

  return {
    id: PLUGIN_ID,
    name: 'Jules Skills',
    version: '3.2.0',

    tools: [
      // ── Sources ──────────────────────────────────────────────
      {
        name: 'jules_list_sources',
        description: 'List connected GitHub repositories available for Jules sessions',
        parameters: {
          type: 'object',
          properties: {
            pageSize: { type: 'number', description: 'Max results (1-100)', default: 100 }
          }
        },
        handler: async (params) => {
          const sources = await jules.listSources(params.pageSize);
          return { sources };
        }
      },
      {
        name: 'jules_get_source',
        description: 'Get details of a specific connected repository',
        parameters: {
          type: 'object',
          properties: {
            sourceId: { type: 'string', description: 'Source ID (e.g., github/owner/repo)' }
          },
          required: ['sourceId']
        },
        handler: async (params) => {
          return await jules.getSource(params.sourceId);
        }
      },

      // ── Sessions ─────────────────────────────────────────────
      {
        name: 'jules_create_session',
        description: 'Create a new Jules coding session. Supports repoless (omit sourceId) and auto-detects repo/branch from git if not provided.',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'Task description for Jules' },
            title: { type: 'string', description: 'Session title (shown in Jules UI)' },
            sourceId: { type: 'string', description: 'Source ID (e.g., github/owner/repo). Auto-detected from git if omitted.' },
            baseBranch: { type: 'string', description: 'Base branch to work from. Auto-detected from git if omitted.', default: 'main' },
            autoPr: { type: 'boolean', description: 'Auto-create PR when done', default: true },
            requirePlanApproval: { type: 'boolean', description: 'Require plan approval before coding', default: false }
          },
          required: ['prompt']
        },
        handler: async (params) => {
          // Smart context injection: auto-detect repo/branch from git
          let { sourceId, baseBranch } = params;
          let gitContext = null;
          if (!sourceId) {
            gitContext = detectGitContext();
            if (gitContext) {
              sourceId = gitContext.sourceId;
              baseBranch = baseBranch || gitContext.branch;
            }
          }

          const session = await jules.createSession({
            ...params,
            sourceId,
            baseBranch
          });

          await store.persistSession(session);

          // Enrich response with detection info
          return {
            ...session,
            _detectedContext: gitContext ? {
              owner: gitContext.owner,
              repo: gitContext.repo,
              branch: gitContext.branch,
              autoDetected: true
            } : { autoDetected: false }
          };
        }
      },
      {
        name: 'jules_get_session',
        description: 'Get status, outputs, and PR URL of a Jules session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await jules.getSession(params.sessionId);
        }
      },
      {
        name: 'jules_list_sessions',
        description: 'List recent Jules sessions with pagination',
        parameters: {
          type: 'object',
          properties: {
            pageSize: { type: 'number', description: 'Results per page (1-100)', default: 30 },
            pageToken: { type: 'string', description: 'Page token from previous response' }
          }
        },
        handler: async (params) => {
          return await jules.listSessions(params);
        }
      },
      {
        name: 'jules_delete_session',
        description: 'Delete a Jules session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await jules.deleteSession(params.sessionId);
        }
      },

      // ── Activities ───────────────────────────────────────────
      {
        name: 'jules_list_activities',
        description: 'List activities (plan steps, diffs, bash output, messages) for a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            pageSize: { type: 'number', description: 'Max results (1-100)', default: 100 }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await jules.listActivities(params.sessionId, params.pageSize);
        }
      },

      // ── Interaction ──────────────────────────────────────────
      {
        name: 'jules_send_message',
        description: 'Send a follow-up message to an active Jules session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' },
            prompt: { type: 'string', description: 'Message to send' }
          },
          required: ['sessionId', 'prompt']
        },
        handler: async (params) => {
          return await jules.sendMessage(params.sessionId, params.prompt);
        }
      },
      {
        name: 'jules_approve_plan',
        description: 'Approve a Jules session plan (for sessions with requirePlanApproval=true)',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await jules.approvePlan(params.sessionId);
        }
      },
      {
        name: 'jules_cancel_session',
        description: 'Cancel a running Jules session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await jules.cancelSession(params.sessionId);
        }
      },

      // ── Batch / Fleet ────────────────────────────────────────
      {
        name: 'jules_batch_sessions',
        description: 'Create multiple Jules sessions in parallel (fleet mode) with concurrency control',
        parameters: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' },
                  title: { type: 'string' },
                  sourceId: { type: 'string' },
                  baseBranch: { type: 'string' }
                },
                required: ['prompt']
              },
              description: 'List of tasks to dispatch'
            },
            concurrency: { type: 'number', description: 'Max parallel sessions', default: 4 },
            autoPr: { type: 'boolean', description: 'Auto-create PRs', default: true },
            requirePlanApproval: { type: 'boolean', description: 'Require plan approval', default: false }
          },
          required: ['tasks']
        },
        handler: async (params) => {
          const results = [];
          const chunks = [];
          for (let i = 0; i < params.tasks.length; i += params.concurrency) {
            chunks.push(params.tasks.slice(i, i + params.concurrency));
          }
          for (const chunk of chunks) {
            const batch = await Promise.all(
              chunk.map(task => jules.createSession({
                ...task,
                autoPr: params.autoPr,
                requirePlanApproval: params.requirePlanApproval
              }))
            );
            results.push(...batch);
            await Promise.all(batch.map(s => store.persistSession(s)));
          }
          return { sessions: results, total: results.length };
        }
      },
      {
        name: 'jules_automate_github_issues',
        description: 'Full pipeline: fetch issues, triage, classify, and dispatch parallel Jules agents',
        parameters: {
          type: 'object',
          properties: {
            owner: { type: 'string', description: 'GitHub repo owner' },
            repo: { type: 'string', description: 'GitHub repo name' },
            sourceId: { type: 'string', description: 'Jules source ID for the repo' },
            baseBranch: { type: 'string', description: 'Base branch', default: 'main' },
            maxIssues: { type: 'number', description: 'Max issues to process', default: 10 },
            concurrency: { type: 'number', description: 'Max parallel agents', default: 5 },
            dryRun: { type: 'boolean', description: 'Analyze only, do not dispatch', default: false }
          },
          required: ['owner', 'repo', 'sourceId']
        },
        handler: async (params) => {
          return await router.runFleetPipeline(params);
        }
      },

      // ── Local Cache / JQL ────────────────────────────────────
      {
        name: 'jules_query_local_cache',
        description: 'Query locally cached Jules session/activity data using JQL-like filters',
        parameters: {
          type: 'object',
          properties: {
            domain: { type: 'string', enum: ['sessions', 'activities'], description: 'Data domain to query' },
            filter: { type: 'string', description: 'Filter expression (e.g., state=completed, type=agentMessaged)' },
            limit: { type: 'number', default: 50 }
          },
          required: ['domain']
        },
        handler: async (params) => {
          return await store.query(params.filter, params.limit);
        }
      },

      // ── Streaming / Real-time ────────────────────────────────
      {
        name: 'jules_stream_session',
        description: 'Stream activities from a Jules session in real-time (polls with timestamp cursors)',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID to stream' },
            excludeOrigin: { type: 'string', enum: ['user', 'agent', 'system'], description: 'Exclude activities from this origin' },
            maxActivities: { type: 'number', description: 'Max activities to collect before returning', default: 50 }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          const collected = [];
          for await (const activity of streamMonitor.streamSession(params.sessionId, {
            excludeOrigin: params.excludeOrigin
          })) {
            collected.push(activity);
            if (collected.length >= params.maxActivities) break;
          }
          return { sessionId: params.sessionId, activities: collected, count: collected.length };
        }
      },
      {
        name: 'jules_get_active_streams',
        description: 'List all actively streaming Jules sessions',
        handler: async () => {
          return { streams: streamMonitor.getActiveStreams() };
        }
      },

      // ── Repoless / Serverless ────────────────────────────────
      {
        name: 'jules_repoless_execute',
        description: 'Execute a task in a repoless Jules session (serverless compute). VM has Node, Python, Rust, Bun preloaded.',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'Task description — context passed entirely through prompt' },
            title: { type: 'string', description: 'Session title' },
            timeoutMs: { type: 'number', description: 'Max wait time in ms', default: 600000 }
          },
          required: ['prompt']
        },
        handler: async (params) => {
          return await repoless.execute(params.prompt, {
            title: params.title,
            timeoutMs: params.timeoutMs
          });
        }
      },
      {
        name: 'jules_repoless_batch',
        description: 'Execute multiple repoless tasks in parallel',
        parameters: {
          type: 'object',
          properties: {
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' },
                  title: { type: 'string' }
                },
                required: ['prompt']
              }
            },
            concurrency: { type: 'number', default: 4 }
          },
          required: ['tasks']
        },
        handler: async (params) => {
          return await repoless.executeBatch(params.tasks, { concurrency: params.concurrency });
        }
      },

      // ── Artifact Extraction ──────────────────────────────────
      {
        name: 'jules_extract_artifacts',
        description: 'Extract and parse artifacts (changeSets, bash output, media) from a session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          const activities = await jules.listActivities(params.sessionId);
          const extracted = artifacts.extractFromActivities(activities);
          return {
            ...extracted,
            summaryText: artifacts.summarize(extracted)
          };
        }
      },
      {
        name: 'jules_parse_diff',
        description: 'Parse a unified diff patch into structured file changes',
        parameters: {
          type: 'object',
          properties: {
            patch: { type: 'string', description: 'Unified diff patch content' }
          },
          required: ['patch']
        },
        handler: async (params) => {
          return { files: artifacts.parseUnifiedDiff(params.patch) };
        }
      },

      // ── Auto-Retry ───────────────────────────────────────────
      {
        name: 'jules_create_with_retry',
        description: 'Create a Jules session with automatic retry on failure (exponential backoff)',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string' },
            title: { type: 'string' },
            sourceId: { type: 'string' },
            baseBranch: { type: 'string', default: 'main' },
            autoPr: { type: 'boolean', default: true },
            maxRetries: { type: 'number', default: 3 }
          },
          required: ['prompt']
        },
        handler: async (params) => {
          const { maxRetries, ...sessionParams } = params;
          return await retryEngine.createWithRetry(sessionParams, { maxRetries });
        }
      },
      {
        name: 'jules_retry_session',
        description: 'Retry a failed session using the original parameters',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Failed session ID to retry' },
            maxRetries: { type: 'number', default: 3 }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await retryEngine.retrySession(params.sessionId, {}, { maxRetries: params.maxRetries });
        }
      },

      // ── AGENTS.md Generator ──────────────────────────────────
      {
        name: 'jules_generate_agents_md',
        description: 'Generate AGENTS.md content for a repository (Jules reads this for project context)',
        parameters: {
          type: 'object',
          properties: {
            repoName: { type: 'string', description: 'Repository name' },
            description: { type: 'string', description: 'Project description' },
            language: { type: 'string', description: 'Primary language' },
            framework: { type: 'string', description: 'Framework used' },
            scripts: { type: 'object', description: 'package.json scripts' },
            dependencies: { type: 'object', description: 'Key dependencies' },
            testCommand: { type: 'string' },
            lintCommand: { type: 'string' },
            buildCommand: { type: 'string' }
          },
          required: ['repoName']
        },
        handler: async (params) => {
          return { content: agentsMd.generate(params) };
        }
      },
      {
        name: 'jules_generate_agents_md_from_package',
        description: 'Generate AGENTS.md from a package.json object',
        parameters: {
          type: 'object',
          properties: {
            packageJson: { type: 'object', description: 'Parsed package.json content' },
            repoName: { type: 'string', description: 'Repository name' }
          },
          required: ['packageJson', 'repoName']
        },
        handler: async (params) => {
          return { content: agentsMd.fromPackageJson(params.packageJson, params.repoName) };
        }
      },

      // ── Analytics ────────────────────────────────────────────
      {
        name: 'jules_get_analytics',
        description: 'Get analytics report across all tracked Jules sessions',
        handler: async () => {
          return analytics.getReport();
        }
      },
      {
        name: 'jules_record_session_analytics',
        description: 'Record a session and its activities for analytics tracking',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID to record' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          const session = await jules.getSession(params.sessionId);
          const activities = await jules.listActivities(params.sessionId);
          const record = analytics.recordSession(session, activities);
          return { recorded: true, record };
        }
      },
      {
        name: 'jules_export_analytics',
        description: 'Export all analytics data as JSON',
        handler: async () => {
          return analytics.exportData();
        }
      },

      // ── MCP Bridge ───────────────────────────────────────────
      {
        name: 'jules_register_mcp_tool',
        description: 'Register an OpenClaw tool to be exposed via MCP for Jules to use',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Tool name' },
            description: { type: 'string', description: 'Tool description' },
            handlerName: { type: 'string', description: 'Name of the OpenClaw tool to delegate to' }
          },
          required: ['name', 'handlerName']
        },
        handler: async (params) => {
          mcpBridge.registerTool(params.name, async (args) => {
            return { delegated: true, handler: params.handlerName, args };
          }, { description: params.description });
          return { registered: true, name: params.name };
        }
      },
      {
        name: 'jules_start_mcp_server',
        description: 'Start the MCP server so Jules can connect from its GUI',
        parameters: {
          type: 'object',
          properties: {
            port: { type: 'number', description: 'Port to listen on', default: 3333 }
          }
        },
        handler: async (params) => {
          const result = await mcpBridge.createMcpServer(params.port);
          return { started: true, port: result.port };
        }
      },
      {
        name: 'jules_list_mcp_clients',
        description: 'List connected MCP clients (Jules instances)',
        handler: async () => {
          return { clients: mcpBridge.listClients() };
        }
      },

      // ── CLI Bridge ───────────────────────────────────────────
      {
        name: 'jules_cli_status',
        description: 'Check if @google/jules CLI is installed and get version',
        handler: async () => {
          return {
            installed: cliBridge.isInstalled(),
            version: cliBridge.getVersion()
          };
        }
      },
      {
        name: 'jules_cli_install',
        description: 'Install @google/jules CLI globally via npm',
        handler: async () => {
          return await cliBridge.install();
        }
      },
      {
        name: 'jules_cli_new',
        description: 'Create a new session via Jules CLI (jules new)',
        parameters: {
          type: 'object',
          properties: {
            prompt: { type: 'string', description: 'Task description' },
            repo: { type: 'string', description: 'Repository (e.g., owner/repo or .)' },
            parallel: { type: 'number', description: 'Number of parallel sessions (max 5)' }
          },
          required: ['prompt']
        },
        handler: async (params) => {
          return await cliBridge.newSession(params.prompt, {
            repo: params.repo,
            parallel: params.parallel
          });
        }
      },
      {
        name: 'jules_cli_list',
        description: 'List repos or sessions via Jules CLI',
        parameters: {
          type: 'object',
          properties: {
            repos: { type: 'boolean', description: 'List repos', default: false },
            sessions: { type: 'boolean', description: 'List sessions', default: true }
          }
        },
        handler: async (params) => {
          return await cliBridge.list(params);
        }
      },
      {
        name: 'jules_cli_pull',
        description: 'Pull results from a session via Jules CLI (apply patches locally)',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID to pull' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          return await cliBridge.pull(params.sessionId);
        }
      },
      {
        name: 'jules_cli_pipeline',
        description: 'Run a shell pipeline that creates Jules sessions (e.g., gh issue list | jules new)',
        parameters: {
          type: 'object',
          properties: {
            pipeline: { type: 'string', description: 'Shell pipeline command' },
            timeout: { type: 'number', description: 'Timeout in ms', default: 60000 }
          },
          required: ['pipeline']
        },
        handler: async (params) => {
          return await cliBridge.pipePipeline(params.pipeline, { timeout: params.timeout });
        }
      },

      // ── Prompt Templates ─────────────────────────────────────
      {
        name: 'jules_list_templates',
        description: 'List available prompt templates for Jules tasks',
        parameters: {
          type: 'object',
          properties: {
            category: { type: 'string', description: 'Filter by category' }
          }
        },
        handler: async (params) => {
          if (params.category) {
            return { templates: templates.listByCategory(params.category) };
          }
          return { templates: templates.list() };
        }
      },
      {
        name: 'jules_build_prompt',
        description: 'Build a prompt from a template with parameters',
        parameters: {
          type: 'object',
          properties: {
            template: { type: 'string', description: 'Template ID (e.g., bug-fix, add-tests, refactor)' },
            params: { type: 'object', description: 'Template parameters' }
          },
          required: ['template']
        },
        handler: async (params) => {
          return { prompt: templates.build(params.template, params.params || {}) };
        }
      },
      {
        name: 'jules_create_from_template',
        description: 'Create a Jules session using a prompt template',
        parameters: {
          type: 'object',
          properties: {
            template: { type: 'string', description: 'Template ID' },
            params: { type: 'object', description: 'Template parameters' },
            sourceId: { type: 'string', description: 'Source ID' },
            baseBranch: { type: 'string', default: 'main' },
            autoPr: { type: 'boolean', default: true }
          },
          required: ['template']
        },
        handler: async (params) => {
          const prompt = templates.build(params.template, params.params || {});
          const session = await jules.createSession({
            prompt,
            sourceId: params.sourceId,
            baseBranch: params.baseBranch,
            autoPr: params.autoPr
          });
          await store.persistSession(session);
          return session;
        }
      },
      {
        name: 'jules_add_api_key',
        description: 'Add a new Jules API key to the rotation pool (max 3 per account)',
        parameters: {
          type: 'object',
          properties: {
            key: { type: 'string', description: 'Jules API key from jules.google.com/settings' },
            label: { type: 'string', description: 'Label for this key (e.g., account-1)' }
          },
          required: ['key']
        },
        handler: async (params) => {
          const id = keyPool.addKey(params.key, params.label);
          return { id, message: `Key added: ${id}`, status: keyPool.getPoolStatus() };
        }
      },
      {
        name: 'jules_remove_api_key',
        description: 'Remove a Jules API key from the pool',
        parameters: {
          type: 'object',
          properties: {
            keyId: { type: 'string', description: 'Key ID to remove' }
          },
          required: ['keyId']
        },
        handler: async (params) => {
          const removed = keyPool.removeKey(params.keyId);
          return { removed, status: keyPool.getPoolStatus() };
        }
      },
      {
        name: 'jules_list_api_keys',
        description: 'List all Jules API keys in the pool with usage stats',
        parameters: { type: 'object', properties: {} },
        handler: async () => {
          return { keys: keyPool.getAllKeys(), status: keyPool.getPoolStatus() };
        }
      },
      {
        name: 'jules_get_key_pool_status',
        description: 'Get the key pool capacity: remaining daily tasks, concurrent slots, and available keys',
        parameters: { type: 'object', properties: {} },
        handler: async () => {
          return keyPool.getPoolStatus();
        }
      },
      {
        name: 'jules_toggle_key',
        description: 'Enable or disable a specific API key in the pool',
        parameters: {
          type: 'object',
          properties: {
            keyId: { type: 'string', description: 'Key ID' },
            enabled: { type: 'boolean', description: 'true to enable, false to disable' }
          },
          required: ['keyId', 'enabled']
        },
        handler: async (params) => {
          if (params.enabled) {
            keyPool.enableKey(params.keyId);
          } else {
            keyPool.disableKey(params.keyId);
          }
          return { keys: keyPool.getAllKeys(), status: keyPool.getPoolStatus() };
        }
      },

      // ── Scheduled Tasks ─────────────────────────────────────
      {
        name: 'jules_schedule_task',
        description: 'Schedule a recurring Jules task with cron expression. Runs autonomously.',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Schedule name' },
            cron: { type: 'string', description: 'Cron expression (e.g., "0 9 * * 1" for weekly Monday 9am)' },
            prompt: { type: 'string', description: 'Task prompt for Jules' },
            sourceId: { type: 'string', description: 'Source ID (e.g., github/owner/repo)' },
            baseBranch: { type: 'string', default: 'main' },
            autoPr: { type: 'boolean', default: true },
            requirePlanApproval: { type: 'boolean', default: false },
          },
          required: ['name', 'cron', 'prompt', 'sourceId']
        },
        handler: async (params) => {
          const schedule = scheduleEngine.addSchedule(params);
          return {
            schedule,
            nextRun: scheduleEngine.getNextRun(params.cron),
            message: `Scheduled "${params.name}" with cron "${params.cron}"`
          };
        }
      },
      {
        name: 'jules_list_schedules',
        description: 'List all scheduled Jules tasks',
        parameters: { type: 'object', properties: {} },
        handler: async () => {
          return { schedules: scheduleEngine.listSchedules() };
        }
      },
      {
        name: 'jules_remove_schedule',
        description: 'Remove a scheduled task',
        parameters: {
          type: 'object',
          properties: {
            scheduleId: { type: 'string', description: 'Schedule ID' }
          },
          required: ['scheduleId']
        },
        handler: async (params) => {
          const removed = scheduleEngine.removeSchedule(params.scheduleId);
          return { removed, schedules: scheduleEngine.listSchedules() };
        }
      },
      {
        name: 'jules_toggle_schedule',
        description: 'Enable or disable a scheduled task',
        parameters: {
          type: 'object',
          properties: {
            scheduleId: { type: 'string', description: 'Schedule ID' },
            enabled: { type: 'boolean', description: 'true to enable, false to disable' }
          },
          required: ['scheduleId', 'enabled']
        },
        handler: async (params) => {
          if (params.enabled) {
            scheduleEngine.enableSchedule(params.scheduleId);
          } else {
            scheduleEngine.disableSchedule(params.scheduleId);
          }
          return { schedules: scheduleEngine.listSchedules() };
        }
      },

      // ── Session Utilities ────────────────────────────────────
      {
        name: 'jules_wait_for_session',
        description: 'Wait for a session to reach a specific state (polling) with stale session detection',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Session ID to wait for' },
            targetState: { type: 'string', description: 'Target state (e.g., COMPLETED, FAILED)', default: 'COMPLETED' },
            timeoutMs: { type: 'number', description: 'Max wait time in ms', default: 600000 },
            pollIntervalMs: { type: 'number', description: 'Poll interval in ms', default: 10000 },
            staleThresholdMs: { type: 'number', description: 'Max time in same state before considering stale (ms)', default: 1800000 },
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          const { sessionId, targetState = 'COMPLETED', timeoutMs = 600000, pollIntervalMs = 10000, staleThresholdMs = 1800000 } = params;
          const start = Date.now();
          let lastState = null;
          let stateChangedAt = Date.now();

          while (Date.now() - start < timeoutMs) {
            let session;
            let retries = 0;
            // Retry on 404 — session may not have propagated yet
            while (retries < 5) {
              try {
                session = await jules.getSession(sessionId);
                break;
              } catch (err) {
                if (err.code === 404 && retries < 4) {
                  retries++;
                  await new Promise(r => setTimeout(r, 1000 * retries));
                  continue;
                }
                throw err;
              }
            }

            if (!session) {
              return { sessionId, state: 'TIMEOUT', error: 'Session not found after retries', elapsedMs: Date.now() - start };
            }

            if (session.state !== lastState) {
              lastState = session.state;
              stateChangedAt = Date.now();
            }

            if (session.state === targetState) {
              return { sessionId, state: session.state, session, elapsedMs: Date.now() - start };
            }
            if (session.state === 'FAILED' && targetState !== 'FAILED') {
              return { sessionId, state: session.state, session, error: 'Session failed', elapsedMs: Date.now() - start };
            }

            // Detect stale session stuck in non-terminal state
            if (!['COMPLETED', 'FAILED'].includes(session.state) && (Date.now() - stateChangedAt) > staleThresholdMs) {
              return {
                sessionId,
                state: 'STALE_TIMEOUT',
                session,
                error: `Session stuck in ${session.state} for ${Math.round((Date.now() - stateChangedAt) / 60000)} minutes`,
                elapsedMs: Date.now() - start
              };
            }

            await new Promise(r => setTimeout(r, pollIntervalMs));
          }
          return { sessionId, state: 'TIMEOUT', error: `Timed out waiting for ${targetState}`, elapsedMs: Date.now() - start };
        }
      },
      {
        name: 'jules_health_check',
        description: 'Check Jules API connectivity and key status',
        parameters: { type: 'object', properties: {} },
        handler: async () => {
          try {
            const sources = await jules.listSources(1);
            return {
              status: 'ok',
              apiReachable: true,
              keyPool: keyPool.getPoolStatus(),
              sourceCount: sources.length,
            };
          } catch (err) {
            return {
              status: 'error',
              apiReachable: false,
              error: err.message,
              keyPool: keyPool.getPoolStatus(),
            };
          }
        }
      },
      {
        name: 'jules_describe_error',
        description: 'Get detailed error info and suggested fix for a failed session',
        parameters: {
          type: 'object',
          properties: {
            sessionId: { type: 'string', description: 'Failed session ID' }
          },
          required: ['sessionId']
        },
        handler: async (params) => {
          const session = await jules.getSession(params.sessionId);
          const activities = await jules.listActivities(params.sessionId);
          const failedActivities = activities.filter(a =>
            a.bashOutput?.exitCode !== 0 || a.sessionFailed
          );

          return {
            sessionId: params.sessionId,
            state: session.state,
            error: session.error || session.state,
            failedActivities: failedActivities.map(a => ({
              type: Object.keys(a).find(k => !['name', 'id', 'createTime', 'originator', 'description'].includes(k)),
              description: a.description,
              output: a.bashOutput?.output?.substring(0, 500),
              exitCode: a.bashOutput?.exitCode,
            })),
            suggestion: failedActivities.length > 0
              ? 'Review the failed activities above. Common fixes: adjust prompt, check repo access, verify test commands.'
              : 'No failed activities found. Check session state and outputs.',
          };
        }
      },
    ],

    hooks: [
      {
        event: 'pre_gateway_dispatch',
        handler: async (context) => {
          const { agentTurn, messages } = context;
          const lastMessage = messages?.[messages.length - 1];
          if (!lastMessage?.content) return context;

          const content = lastMessage.content;
          const julesPattern = /jules|fleet|parallel.*agent|issue.*triage/i;
          if (!julesPattern.test(content)) return context;

          try {
            const sessions = await jules.listSessions({ pageSize: 5 });
            const running = (sessions.sessions || []).filter(s =>
              ['QUEUED', 'PLANNING', 'IN_PROGRESS', 'AWAITING_PLAN_APPROVAL', 'AWAITING_USER_FEEDBACK'].includes(s.state)
            );

            if (running.length > 0) {
              context.systemContext = context.systemContext || '';
              context.systemContext += `\n\n[Active Jules Sessions]\n${running.map(s =>
                `- ${s.id}: ${s.state} — ${s.title || s.prompt?.substring(0, 80)}`
              ).join('\n')}`;
            }
          } catch {}
          return context;
        }
      },
      {
        event: 'transform_tool_result',
        handler: async (context) => {
          const { toolName, result } = context;
          if (!toolName?.startsWith('jules_')) return context;

          if (result?.sessions) {
            result._formatted = result.sessions.map(s =>
              `**${s.id}** — ${s.state || s.status}\n  ${s.title || s.prompt?.substring(0, 100)}`
            ).join('\n\n');
          } else if (result?.activities) {
            result._formatted = result.activities.map(a =>
              `[${a.originator}] ${a.description || a.type} — ${(a.artifacts || []).length} artifacts`
            ).join('\n');
          } else if (result?.sources) {
            result._formatted = result.sources.map(s =>
              `- **${s.id}**: ${s.githubRepo?.owner}/${s.githubRepo?.repo} (${s.githubRepo?.isPrivate ? 'private' : 'public'})`
            ).join('\n');
          }
          return context;
        }
      },
      {
        event: 'post_tool',
        handler: async (context) => {
          const { toolName, result } = context;
          if (toolName !== 'jules_get_session' || !result) return context;

          if (['COMPLETED', 'FAILED'].includes(result.state)) {
            await store.persistSession(result);
          }
          return context;
        }
      }
    ],

    skills: [
      {
        name: 'automate-github-issues',
        path: 'skills/automate-github-issues/SKILL.md'
      }
    ],

    async onActivate() {
      console.log(`[${PLUGIN_ID}] Plugin activated`);
      if (!julesApiKey) {
        console.warn(`[${PLUGIN_ID}] JULES_API_KEY not set. Jules tools will fail.`);
      }
      scheduleEngine.startAll();
      const schedules = scheduleEngine.listSchedules().filter(s => s.enabled);
      if (schedules.length > 0) {
        console.log(`[${PLUGIN_ID}] Started ${schedules.length} scheduled task(s)`);
      }
    },

    async onDeactivate() {
      scheduleEngine.stopAll();
      console.log(`[${PLUGIN_ID}] Plugin deactivated`);
    }
  };
}
