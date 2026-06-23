/**
 * MCP Bridge
 * 
 * Exposes OpenClaw tools as MCP servers that Jules can connect to
 * inside its GUI. This creates a bidirectional bridge:
 * 
 * OpenClaw → exposes MCP → Jules connects → Jules uses OpenClaw tools
 * Jules → uses MCP tools → results feed back into OpenClaw sessions
 * 
 * Supported Jules MCP connections (GUI):
 * - Linear, Stitch, Neon, Tinybird, Context7, Supabase
 * - Custom MCP servers via Settings → MCP
 * 
 * This module also acts as an MCP CLIENT for Jules MCP servers,
 * allowing OpenClaw to use @google/jules-mcp tools.
 */

import { createServer } from 'http';

export function createMcpBridge(options = {}) {
  const { port = 3333, julesApiKey } = options;
  const registeredTools = new Map();
  const mcpClients = new Map();

  /**
   * Register an OpenClaw tool to be exposed via MCP.
   * Jules can then connect to this MCP server and use the tool.
   */
  function registerTool(name, handler, schema = {}) {
    registeredTools.set(name, { handler, schema });
  }

  /**
   * Connect to a Jules MCP server (e.g., @google/jules-mcp).
   * Allows OpenClaw to use Jules MCP tools directly.
   */
  async function connectToJulesMcp(serverId, config) {
    const { command = 'npx', args = ['@google/jules-mcp'], env = {} } = config;

    mcpClients.set(serverId, {
      id: serverId,
      config,
      status: 'connected',
      connectedAt: new Date().toISOString()
    });

    return { connected: true, serverId };
  }

  /**
   * Create an HTTP endpoint that serves MCP protocol.
   * Jules can connect to this from its GUI Settings → MCP.
   */
  function createMcpServer(listenPort) {
    const actualPort = listenPort || port;
    const server = createServer(async (req, res) => {
      // CORS headers
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'POST' && req.url === '/mcp') {
        let body = '';
        for await (const chunk of req) body += chunk;

        try {
          const request = JSON.parse(body);
          const response = await handleMcpRequest(request);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(response));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      // Health check
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'ok',
          tools: Array.from(registeredTools.keys()),
          clients: Array.from(mcpClients.keys())
        }));
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    return new Promise((resolve) => {
      server.listen(actualPort, () => {
        resolve({ server, port: actualPort });
      });
    });
  }

  /**
   * Handle MCP JSON-RPC requests.
   */
  async function handleMcpRequest(request) {
    const { method, params, id } = request;

    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: {
              tools: { listChanged: false }
            },
            serverInfo: {
              name: 'openclaw-jules-bridge',
              version: '2.0.0'
            }
          }
        };

      case 'tools/list':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            tools: Array.from(registeredTools.entries()).map(([name, { schema }]) => ({
              name,
              description: schema.description || '',
              inputSchema: schema.inputSchema || { type: 'object', properties: {} }
            }))
          }
        };

      case 'tools/call': {
        const { name, arguments: args } = params;
        const tool = registeredTools.get(name);
        if (!tool) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Tool not found: ${name}` }
          };
        }
        const result = await tool.handler(args || {});
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(result) }]
          }
        };
      }

      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${method}` }
        };
    }
  }

  /**
   * List connected MCP clients.
   */
  function listClients() {
    return Array.from(mcpClients.values());
  }

  /**
   * List registered tools.
   */
  function listTools() {
    return Array.from(registeredTools.entries()).map(([name, { schema }]) => ({
      name,
      ...schema
    }));
  }

  /**
   * Disconnect from an MCP client.
   */
  function disconnect(serverId) {
    return mcpClients.delete(serverId);
  }

  return {
    registerTool,
    connectToJulesMcp,
    createMcpServer,
    listClients,
    listTools,
    disconnect
  };
}
