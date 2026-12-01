# Dashboard API (WF13)

`dashboard.html` talks to a single n8n webhook. Any other client, such as a future React or Lovable app, can use the same API.

```
POST https://<n8n-host>/webhook/erp-app
Content-Type: application/json
X-API-Key: <key>
```

- **Auth:** the key is checked by the n8n Header Auth credential. A missing or wrong key returns `403 Authorization data is wrong!`.
- **CORS:** all origins are allowed. The API key is the access control, not the origin.
- **Responses** are JSON: `{ "ok": true, "action": "...", ... }`, or on failure `{ "ok": false, "error": "..." }`.

## Actions

### `schema`
```json
{ "action": "schema" }
```
Returns the 4 project tables (Invoices, Leads, Products, Tasks) with their fields, types and options, plus per-field `writable` and per-table `canCreate`, `canUpdate`, and `canDelete: false`. The UI builds its forms from this response.

### `list`
```json
{ "action": "list", "table": "Leads", "pageSize": 100, "offset": "itr..." }
```
Returns `{ records: [{ id, createdTime, fields }], offset }`, using Airtable paging (100 records max per page). If `offset` is not null, send it back to get the next page.

### `create`
```json
{ "action": "create", "table": "Tasks", "fields": { "Title": "להתקשר לספק", "DueDate": "2026-12-06" } }
```
Returns `201 { record, ignoredFields, note }`. Fields that aren't writable are dropped and listed in `ignoredFields`.

### `update`
```json
{ "action": "update", "table": "Invoices", "id": "recXXXXXXXXXXXXXX", "fields": { "Amount": 2500 } }
```
Returns `{ record, ignoredFields, reissued }`.

### `chat`
```json
{ "action": "chat", "message": "כמה הכנסות היו החודש?", "sessionId": "browser-123" }
```
Returns `{ reply, sessionId }`. This is the same manager agent as the Telegram bot (WF9): exact snapshot, Airtable tools, Calculator, and Create Task. Memory is kept per `sessionId` (last 10 turns).

## Write rules

| Table | Writable fields | Notes |
|---|---|---|
| Invoices | CustomerId, Amount, InvoiceDate, DocType | Number, VAT, Total, Status, and PdfUrl are set by the system. See *Invoice edits* below. |
| Leads | Name, Email, Company, Status | On create, Status is always dropped so WF2 processes the new lead |
| Products | Name, Category, Price, Description, InStock | Re-run WF7 afterwards to refresh the bot's index |
| Tasks | Title, Status, DueDate, Notes, Source | New tasks default to `Status=Open`, `Source=ERP dashboard` |

- There is **no delete** action.
- `typecast` is on, so Airtable converts values such as dates and select options.

### Invoice edits
WF1 runs only for new records, so WF13 handles invoice edits itself:

1. It loads the current invoice, merges in the edit, and validates the result like WF1: CustomerId is required, Amount must be > 0, DocType must be valid, and the date must be YYYY-MM-DD. Invalid data returns `400`.
2. If anything changed, or the invoice was in `Error`, it recalculates VatAmount and Total (17% or 18% by date), assigns the next `INV-####` if the invoice has no number, and sets **Status = Pending**.
3. WF8 then issues a new document with a new Drive file and `PdfUrl`. The response has `reissued: true`.

## Errors

| Case | HTTP | Manager email |
|---|---|---|
| Unknown action or table, invalid id, no writable fields, invalid invoice edit | 400 | no |
| Airtable rejects the data (bad field or value, unknown record) | 400 with Airtable's message | no |
| Airtable down, auth or rate-limit error, network error | 502 | yes |
| The AI agent fails or returns an empty answer | 502 (Hebrew apology) | yes |

## Example (curl)

```bash
curl -s https://n8n.example.com/webhook/erp-app \
  -H "Content-Type: application/json" -H "X-API-Key: $ERP_APP_API_KEY" \
  -d '{"action":"list","table":"Products","pageSize":5}'
```
