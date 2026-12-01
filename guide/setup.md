# Setup: run your own copy

This guide recreates the whole system from the repo. Plan about an hour. Most of that time goes into creating credentials.

## Prerequisites

| Service | What you need |
|---|---|
| n8n | A self-hosted or cloud instance (tested on n8n 2.x with the AI/LangChain nodes). It must be reachable from the internet for the Telegram and webhook triggers. |
| Airtable | A base and a Personal Access Token with `data.records:read/write` and `schema.bases:read` |
| OpenAI | An API key (models `gpt-5.4-mini` and `text-embedding-3-small`) |
| Google | A Gmail account and Google Drive (OAuth2 in n8n) |
| Telegram | 2 bots from @BotFather: one for the manager, one for customers |
| Qdrant | A Qdrant Cloud cluster (the free tier is enough) with an API key |

## 1. Airtable

1. Create a base with the 4 tables in [`config/airtable-schema.json`](../config/airtable-schema.json): **Invoices, Leads, Products, Tasks**, using the same field names and types.
   - `Status` fields are **plain text**, not single select.
   - `Created` fields are **Created time**; the Airtable triggers poll on them.
   - Currency fields use the ₪ symbol, precision 2. Set this in the UI; the API can't change field options.
   - `Invoices.DocType` is a single select with the options חשבונית מס / קבלה / חשבונית.
   - Relations between tables are text keys (`CUST-0001`), not linked records.
2. Import the demo catalog from [`config/seed-products.json`](../config/seed-products.json): 18 products, 2 of them out of stock. You can paste it through the API or a CSV.

## 2. n8n credentials

Create these credentials in n8n. The names don't matter, because you'll pick them on each node after the import.

| Credential type | Used by |
|---|---|
| Airtable Personal Access Token | WF1, 2, 3, 4, 7, 8, 9, 13 |
| OpenAI | WF3, 4, 5, 6, 7, 9, 13 |
| Gmail OAuth2 | WF3, 4, error notifier |
| Google Drive OAuth2 | WF6, 8 |
| Telegram API (manager bot token) | WF9 |
| Telegram API (customers bot token) | WF5 |
| Qdrant API (URL + key) | WF5, 6, 7 |
| Header Auth (name `X-API-Key`, value = a long random key you choose) | WF13 |

## 3. Import the workflows

Import the files in [`workflows/`](../workflows) (n8n → *Import from File*) **in this order**:

1. `ERRORS_Notify_Manager.json`. **Publish it first**, because n8n won't accept an unpublished workflow as an error workflow. Note its new workflow ID.
2. All the others.

Then, in every imported workflow:

- **Credentials:** open each node with a red credential and pick yours.
- **Error notifier ID:** set *Settings → Error workflow* to the notifier, and in every `Report Error to Manager` node choose the notifier from the list (the exports point to the original ID `k4V1DVp2z7NisXXS`).
- **Airtable IDs:** the exports use base `appqhE9Akky4A8xpb` and the original table IDs. Re-select your base and tables in the Airtable nodes, or search and replace the IDs in the JSON before importing. WF13's `Validate Request` Code node also has the base and table IDs in its `TABLES` map.

Instance-specific values to change:

| Where | Value | Change to |
|---|---|---|
| Error notifier → `Email Manager` | `aitests@ranshahar.com` | the manager's email |
| WF4 → `Email Manager About Hot Lead` | same address | the manager's email |
| WF9 → `Is Owner?` | chat ID `8181689451` | your Telegram chat ID (send `/start` to the bot and read it from the execution) |
| WF6 → `Download Policy Doc` | Drive file ID | the ID of your uploaded policy file (step 4) |
| WF3 / WF5 / WF8 prompts and template | business name, address, phone | your business details (they must match `docs/policy.md`) |
| `dashboard.html` → `DEFAULT_URL` | `https://n8n.ranshahar.com/webhook/erp-app` | your n8n webhook URL (it can also be changed in the UI under "הגדרות מתקדמות") |

## 4. RAG content

1. Upload [`docs/policy.md`](../docs/policy.md) to Google Drive and put its file ID in WF6.
2. Run **WF6** (policy → `erp_policy`) and **WF7** (products → `erp_products`) once by hand. They create the Qdrant collections themselves (1536-dim, cosine).
3. Re-run WF6 after a policy change and WF7 after product, price, or stock changes.

## 5. Publish

Publish (activate) WF1, 2, 3, 4, 5, 8, 9 and 13. WF6 and WF7 are manual and stay inactive.

> ⚠️ **WF3 sends real emails** to every lead with Status `New`. Use addresses you own while testing.
> Telegram allows one webhook per bot, so only one active workflow may use each bot's trigger.

## 6. Dashboard

Open `dashboard.html` locally, or from GitHub Pages: *Settings → Pages → Deploy from branch `main` / root*. Enter your Header Auth key and connect. The page has no secrets and can be public.

## 7. Smoke test

| Test | Expected result |
|---|---|
| Add an invoice in Airtable (CustomerId, Amount) | About 1 minute: `INV-####`, VAT, `Pending`. About 1 more minute: `Issued` + Drive link |
| Add an invoice with Amount 0 | `Error: Amount must be greater than 0` + email |
| Add a lead with your own email | `New`. The next WF3 run sends a cold email; reply to it, and WF4 classifies the reply |
| Message the customer bot "מה מדיניות ההחזרות?" | An answer from the policy |
| Message the manager bot "כמה הכנסות החודש?" | Exact revenue before and incl. VAT |

## Maintenance scripts

The scripts in [`scripts/`](../scripts) regenerate the repo artifacts. They read tokens only from environment variables (see [`.env.example`](../.env.example)):

```bash
N8N_MCP_TOKEN=... node scripts/export-workflows.mjs          # workflows/*.json
AIRTABLE_TOKEN=... node scripts/export-airtable-config.mjs   # config/*.json
bash scripts/render-screenshots.sh                          # screenshots/app/ (needs Chrome)
```
