// Exports the project's n8n workflows to workflows/*.json (n8n import format).
// Talks to the n8n instance's MCP server (JSON-RPC over HTTP), so it needs an MCP access token,
// not a REST API key. The token is read from the environment and is never written anywhere.
//
//   N8N_MCP_URL=https://<your-n8n>/mcp-server/http N8N_MCP_TOKEN=... node scripts/export-workflows.mjs
//
// Credentials are exported by reference only (id + name), as n8n always does. Review the output
// before committing anyway.
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.N8N_MCP_URL || 'https://n8n.ranshahar.com/mcp-server/http';
const token = process.env.N8N_MCP_TOKEN;
if (!token) { console.error('Set N8N_MCP_TOKEN'); process.exit(1); }
const outDir = path.resolve(process.argv[2] || 'workflows');

const WORKFLOWS = {
  ptsFmD51zYKoKR9H: 'WF01_Invoices_Validate_VAT.json',
  cJCXcAuyA08dMWEB: 'WF02_Leads_Intake_Dedup.json',
  oLKPKKKDiy8n7vlZ: 'WF03_Leads_Cold_Email_Agent.json',
  '1jecjCulXsYLivld': 'WF04_Leads_Check_Replies.json',
  SR9OSAWA1nQPwTFZ: 'WF05_CS_Customer_Service_Bot.json',
  C4DlRQGh5Syi9zgm: 'WF06_RAG_Policy_To_Vector_Store.json',
  fRTUhj6shyfajeCZ: 'WF07_RAG_Products_To_Vector_Store.json',
  BeO6L8a5nET55K2d: 'WF08_Invoices_Generate_Invoice_Doc.json',
  eUWbL1cbjCoU95is: 'WF09_Manager_Analytics_Bot.json',
  HKSMSt1iw5kLxuIB: 'WF13_App_Dashboard_API.json',
  k4V1DVp2z7NisXXS: 'ERRORS_Notify_Manager.json',
};

async function rpc(payload, sessionId) {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  if (sessionId) headers['mcp-session-id'] = sessionId;
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`HTTP ${res.status} from MCP server`);
  const body = await res.text();
  const sid = res.headers.get('mcp-session-id');
  if (!body.trim()) return [null, sid];
  if (body.trim().startsWith('{')) return [JSON.parse(body), sid];
  const data = body.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim());
  return [data.length ? JSON.parse(data[data.length - 1]) : null, sid];
}

const [, sessionId] = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'erp-exporter', version: '1' } } });
await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, sessionId).catch(() => {});

fs.mkdirSync(outDir, { recursive: true });
for (const [id, file] of Object.entries(WORKFLOWS)) {
  const [r] = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'get_workflow_details', arguments: { workflowId: id } } }, sessionId);
  const w = JSON.parse(r.result.content[0].text).workflow;
  // Standard n8n import format, without instance/runtime fields. Imported workflows start inactive.
  const out = { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings,
    meta: { description: w.description }, tags: w.tags || [], active: false };
  fs.writeFileSync(path.join(outDir, file), JSON.stringify(out, null, 2) + '\n');
  console.log(`${file}  (${w.nodes.length} nodes)`);
}
