# AGENTS.md — AI-ERP Final Project

Context file for AI coding agents (Claude Code, Codex, etc.) working on this repo.
**Keep it current:** in the same turn as any change, update the "Workflows — status", details, "Open items", and "Change log" sections. This applies whenever a workflow, table, credential, or file is added or changed, a bug is found, or a test is run.

## What this project is

An AI-ERP for a fictional Israeli electronics business. Final project for an AI course (John Bryce).
Almost everything runs in the cloud; this repo is the **submission artifact**: exported workflows, invoice templates, RAG docs, screenshots, and a README.

- **Data:** Airtable (the single source of truth)
- **Logic/automation:** n8n (self-hosted, `https://n8n.ranshahar.com`): workflows, AI agents, vector store
- **AI:** OpenAI (chat models + embeddings)
- **Vector store:** Qdrant Cloud (recommended over n8n's in-memory store)
- **Channels:** two Telegram bots (manager and customers), Gmail, Google Drive
- **UI:** `dashboard.html` (RTL web dashboard). It talks only to the WF13 webhook API; a Lovable app may replace it later

## Submission requirements (from the course brief)

1. The GitHub repo must be **Public**.
2. The README shows screenshots of all (or most) automations.
3. The repo contains:
   - `workflows/` — n8n workflows exported as JSON
   - `templates/` — invoice templates
   - `docs/` — documents fed into RAG
4. The README links to the app.
5. There are at least **3 error-handling mechanisms**.
6. Israeli tax rules: VAT **18%** (17% before 01/01/2025), running document numbers, and the document types tax invoice, receipt, and invoice.

## Security rules (public repo!)

- **Never commit** tokens, API keys, `.env` files, or credentials. That includes `dashboard.html` when it contains an Airtable PAT.
- Secrets live in **user environment variables** on the dev machine (`AIRTABLE_TOKEN`, `N8N_MCP_TOKEN`, optionally `QDRANT_URL` / `QDRANT_API_KEY`). Credentials inside n8n stay in n8n.
- Review exported n8n JSON before committing. Credentials are referenced by ID only, but check for hardcoded keys and URLs.

## Conventions

- **n8n workflow names:** `FINAL_PROJECT_<AREA>_<detail>`, e.g. `FINAL_PROJECT_INVOICES_WF1_Validate_VAT`.
- **Workflow numbering** follows the course brief (WF1–WF9, WF13). Keep the numbers stable.
- **Airtable `Status` fields** are plain text, never Single select.
- **`Created` fields** are of type Created time. The Airtable triggers poll on them.
- **Relations between tables** are text foreign keys (e.g. `CUST-0001`), not Airtable linked records.
- **Build process:** build one workflow at a time, quick-test each with pinned data, and run a full end-to-end test at the end.
- Use the existing n8n credentials (listed below). Don't create new ones without asking.

## Airtable — base "ERP mgmt project" (`appqhE9Akky4A8xpb`)

| Table | ID | Fields |
|---|---|---|
| Invoices | `tbl6iV59fqsXYIjDW` | InvoiceNumber (text, primary), CustomerId (text), Amount / VatAmount / Total (currency), Status (text), PdfUrl (url), Created (created time), **InvoiceDate** (date, extra field, sets the VAT rate), **DocType** (single select: חשבונית מס / קבלה / חשבונית; empty → WF1 sets חשבונית מס) |
| Leads | `tbl2Y8qcfM6oyGjIb` | Name (primary), Email, Company, Status (text), Created (created time), **ContactedAt** (date-time, Asia/Jerusalem; set by WF3), **ThreadId** (text; Gmail thread of the cold email, used by WF4), **RepliedAt** (date-time, Asia/Jerusalem; set by WF4), **ReplySummary** (long text; WF4's Hebrew AI summary of the reply) |
| Products | `tbljBLzg5drIx3rqg` | Name (primary), Category, Price (currency), Description (long text), InStock (checkbox). **18 demo products** (laptops, phones, tablets, audio, monitors, smart home, accessories; Hebrew descriptions; 2 out of stock: ASUS ROG Strix G16, TP-Link Tapo C200) |
| Tasks | `tblwo3SIpKnlJmEvv` | Title (primary), Status (text: `Open` / `Done`), **DueDate** (date, ISO), **Notes** (long text), **Source** (text; WF9 writes `Manager bot (Telegram)`). No Created field: the Meta API can't create Created-time fields, so the record's `createdTime` is used instead (add one in the UI if needed) |

Notes:
- All currency fields (Invoices Amount / VatAmount / Total, Products Price) use **₪ (ILS)**, precision 2. The symbol is display-only: the API and n8n work with plain numbers. Generated documents (WF8) must format amounts as `₪`.
- Airtable's Meta API **cannot change a field's type or options** (e.g. the currency symbol). Make such changes manually in the UI.
- The default "Table 1" is still in the base and can be deleted.

## n8n credentials (existing, reuse these)

| Purpose | Credential name | ID |
|---|---|---|
| Airtable | Airtable Personal Access Token account | `crMFZNZuoGYkU4ol` |
| OpenAI | OpenAI account | `mIcuGv0DSwdKmg34` |
| Gmail | Gmail account | `NW3bfUsJsOCiKBpM` |
| Google Drive | Google Drive account | `JIx6jcgaORlzfQGz` |
| Telegram (old/default bot; was auto-assigned to WF5 by mistake, not used now) | Telegram account | `8EXl1R1uMRtYv8Fe` |
| Telegram (manager bot, `erp_telegram_manager_bot`) | Telegram Manager bot | `t629ra1oVZV5oWeO` |
| Telegram (customers bot, `erp_telegram_costumers_bot`) | Telegram Customers Bot | `WtBnwDHHIrpZpWlX` |
| Qdrant | Qdrant account | `4ii12iD1WRYMrvwu` |

Suggested models: `gpt-5.4-mini` for agents, `text-embedding-3-small` for RAG.

## Qdrant (vector store)

- **Cluster:** the user's existing Qdrant Cloud cluster, `https://c19be776-364f-4cea-a8a8-1a03d31cadd3.us-east-1-1.aws.cloud.qdrant.io` (REST on 443; the URL is not secret, the API key lives only in the n8n credential). The cluster also holds unrelated collections (College, InsectsVector, MovieZ, Qvector); don't touch them.
- **Project collections** (one per workflow, prefixed `erp_`, 1536-dim, Cosine, created by the workflows themselves):
  - `erp_policy`: WF6, policy chunks. Payload metadata: `source=policy`, `fileName`.
  - `erp_products`: WF7, one point per product. Payload metadata: `source=products`, `name`, `category`, `price`, `inStock`, `airtableId`.
- The n8n Qdrant node uses payload keys `content` / `metadata` (defaults). WF5 must use the same collections, the same embedding model (`text-embedding-3-small`), and the same keys.
- The Qdrant insert node has no "clear collection" option, so WF6/WF7 call the REST API through HTTP Request nodes that use the existing Qdrant credential (`predefinedCredentialType: qdrantApi`). `DELETE /collections/<name>` returns 200 with `result:false` when the collection doesn't exist, so no special 404 handling is needed.

## Workflows — status

| WF | Purpose | Trigger | n8n name / ID | Status |
|---|---|---|---|---|
| 1 | Validate invoice, running number, VAT, Status=Pending | Airtable trigger on Invoices (every minute) | `FINAL_PROJECT_INVOICES_WF1_Validate_VAT` / `ptsFmD51zYKoKR9H` | ✅ built, **E2E live-tested** 2026-12-01 (valid → INV-0003 → WF8 Issued; invalid → Error + email). Bug fixed: typecast on Save Invoice as Pending; **published (active)** |
| 8 | Build Hebrew RTL HTML invoice, upload to Drive, set PdfUrl, Status=Issued | Schedule (every minute), Status=Pending | `FINAL_PROJECT_INVOICES_WF8_Generate_Invoice_Doc` / `BeO6L8a5nET55K2d` | ✅ built, live-tested; **published (active)** 2026-12-01 |
| 2 | Lead intake + duplicate filtering | Airtable trigger on Leads (every minute) | `FINAL_PROJECT_LEADS_WF2_Intake_Dedup` / `cJCXcAuyA08dMWEB` | ✅ built, **E2E live-tested** 2026-12-01 (New / Duplicate with case+space normalization / Error + email); **published (active)** |
| 3 | Sales agent — cold emails (one lead per run) | Every 3 h | `FINAL_PROJECT_LEADS_WF3_Cold_Email_Agent` / `oLKPKKKDiy8n7vlZ` | ✅ built, live-tested (success + Gmail-failure paths); **published (active)** 2026-12-01 |
| 4 | Sales agent — check replies, update lead status | Every 30 min (Gmail) | `FINAL_PROJECT_LEADS_WF4_Check_Replies` / `1jecjCulXsYLivld` | ✅ built, live-tested end to end (real reply → Replied - Interested + hot-lead email; no-reply; Gmail failure); **published (active)** 2026-12-01 |
| 5 | Customer-service agent (RAG) | Telegram bot #2 (customers, all chats) | `FINAL_PROJECT_CS_WF5_Customer_Service_Bot` / `SR9OSAWA1nQPwTFZ` | ✅ built, RAG-tested (exec 512) and live-tested in Telegram (exec 513–517: greeting, policy, products/out of stock, memory follow-up, photo); **published (active)** |
| 6 | Policy text → vector store | Manual | `FINAL_PROJECT_RAG_WF6_Policy_To_Vector_Store` / `C4DlRQGh5Syi9zgm` | ✅ built, live-tested (13 chunks in `erp_policy`; re-run without duplicates; Drive-failure path → manager email). Manual, so no activation needed |
| 7 | Products → vector store | Manual | `FINAL_PROJECT_RAG_WF7_Products_To_Vector_Store` / `fRTUhj6shyfajeCZ` | ✅ built, live-tested (18 products → 18 points in `erp_products`). Manual, so no activation needed |
| 9 | Manager agent (analytics + create tasks) | Telegram bot #1 `erp_telegram_manager_bot` (owner chat ID 8181689451 only) | `FINAL_PROJECT_MANAGER_WF9_Analytics_Bot` / `eUWbL1cbjCoU95is` | ✅ built, pin-tested with real AI (exec 518–521) and **live-tested in Telegram** (exec 523–528: greeting, revenue, memory follow-up, leads, reminder → task, photo); **published (active)** |
| 13 | App webhook (read/write/chat) for `dashboard.html` | Webhook `POST /webhook/erp-app` (header `X-API-Key`) | `FINAL_PROJECT_APP_WF13_Dashboard_API` / `HKSMSt1iw5kLxuIB` | ✅ built, pin-tested (exec 529); **published (active)**. CORS + auth rejection live-tested; requests with the real key not yet tested (user, via dashboard.html) |
| — | Generic error notifier → email to manager | Execute Workflow Trigger (reported errors) + Error Trigger (crashes) | `FINAL_PROJECT_ERRORS_Notify_Manager` / `k4V1DVp2z7NisXXS` | ✅ built, email-tested; **published (active)** |

### WF1 details
- **Validation:** CustomerId must be non-empty, Amount must be > 0, and DocType must be one of חשבונית מס / קבלה / חשבונית (empty defaults to חשבונית מס). Otherwise Status is set to `Error: <reason>`. WF1 writes DocType back, so WF8 prints it as the document title.
- **Numbering:** `INV-0001`… The workflow takes the highest existing `INV-####` and adds 1 (plus the item index when several invoices arrive in the same poll). An existing InvoiceNumber is kept as is.
- **VAT:** the rate is 17% if InvoiceDate is before `2025-01-01`, otherwise 18%. The date comes from InvoiceDate if set, else from Created. The workflow writes VatAmount, Total, and InvoiceDate, and sets Status to `Pending`.

### WF8 details
- **Flow:** Schedule (every minute) → Airtable search `{Status}='Pending'` → loop one invoice at a time → **"בניית HTML"** (Set node holding the template; source copy in `templates/invoice_template.html`) → find-or-create Drive folders → Convert to File (`text/html`) → Drive upload → Airtable update.
- **Drive layout:** `My Drive/FinalProjectInvoicesFolder/YYYY/MM/INV-####_YYYY-MM-DD.html`, by InvoiceDate (or Created). Every level is found by an exact Drive query or created if missing, so there are no hardcoded folder IDs. Root folder ID: `1oJixQMAeJ7_O4alpYi363bL3hyxX2kZZ`.
- **Output:** PdfUrl is set to the Drive `webViewLink` and Status to `Issued`. On upload failure after 3 retries, Status is set to `Error: Drive upload failed` and the loop continues.
- **Document:** title is `DocType` if the field exists, otherwise `חשבונית מס`. Amounts are shown as `₪1,180.00`, VAT 17%/18% by date. No PDF conversion: per the course doc, open the file in Drive with Google Docs, then File → Download → PDF.
- **Gotcha:** Airtable node v2.2 *search* returns `{ id, createdTime, fields: {...} }`, so the record values are under `$json.fields.X`.

### Error notifier details (`FINAL_PROJECT_ERRORS_Notify_Manager`)
- **Purpose:** one generic workflow that emails the manager a clear Hebrew RTL alert for every error. The course doc only asks for "≥3 error-handling mechanisms" and doesn't name a channel. The user chose **email (Gmail)** over Telegram.
- **Recipient:** `aitests@ranshahar.com` (test address), set in the **Email Manager** node (`sendTo`).
- **Entry 1, "Reported Error" (Execute Workflow Trigger):** other workflows call it from their error paths through an **Execute Sub-workflow** node named `Report Error to Manager`.
  - Inputs: `workflowName, step, errorMessage, recordId, recordUrl, details` (all strings).
  - The calling node uses `onError: continueRegularOutput`, so a mail failure never breaks the caller.
- **Entry 2, "Workflow Crashed" (Error Trigger):** set as the **Error Workflow** (`settings.errorWorkflow = k4V1DVp2z7NisXXS`) of every project workflow, so any unhandled crash is emailed with the failing node, message, and execution link. This fires for **production executions only**, not manual or test runs.
- **Must stay published:** n8n refuses to set an unpublished workflow as an error workflow.
- **Connected so far:**
  - WF1: `Mark Invoice as Error → Report Error to Manager`, plus errorWorkflow.
  - WF8: `Mark Upload Error → Report Error to Manager → loop`, plus errorWorkflow.
- **Convention for new workflows:** every new WF must (1) set errorWorkflow to `k4V1DVp2z7NisXXS`, and (2) add a `Report Error to Manager` call after each handled-error node.

### WF2 details
- **Flow:** Airtable trigger (Leads, `Created`) → loop one lead at a time → Normalize (trim Name/Company, lowercase Email) → valid? → search for an *earlier* lead with the same email → Duplicate / New.
- **Validation:** Email must be present and look like an email (no spaces/quotes). Otherwise `Status = Error: <reason>` + `Report Error to Manager`.
- **Dedup rule:** formula `AND(LOWER(TRIM({Email}))='<email>', RECORD_ID()!='<this>', IS_BEFORE(CREATED_TIME(), '<this Created>'))`. The first lead with an email wins; later ones get `Status = Duplicate of <Name>` (the record is kept, not deleted).
- **Output:** valid and unique → `Status = New` (picked up by WF3), with the cleaned Name/Email/Company written back.
- **Lead status lifecycle:** `(empty)` → WF2 → `New` | `Duplicate of X` | `Error: <reason>` → WF3 → `Contacted` | `Error: AI email generation failed` | `Error: Email send failed` → WF4 → `Replied - Interested` | `Replied - Question` | `Replied - Not Interested` | `Replied - Other` | `Replied - Needs review` (AI failed) | `Error: Gmail thread read failed`.

### WF3 details
- **Flow:** Schedule (every 3 h, at :00) → Airtable search `{Status}='New'`, sorted by Created ascending, limit 1 (the **oldest** new lead; one lead per run) → AI Agent **"Write Cold Email"** → Gmail **"Send Cold Email"** → Airtable **"Mark Lead as Contacted"**.
- **Agent:** `gpt-5.4-mini` (OpenAI credential), with tool **Search Products** (Airtable Products, `{InStock}`, up to 20) and a Structured Output Parser that returns `{subject, bodyHtml}`. The system prompt is the אלקטרו-פלוס בע"מ sales persona: Hebrew, about 120 words max, no invented products, prices, or discounts, a soft CTA to reply, and a fixed signature. If Products is empty, the email stays general (verified).
- **Email:** HTML wrapped in `<div dir="rtl">`, sender name `אלקטרו-פלוס - מכירות`, no n8n attribution. It is sent from the Gmail credential's account.
- **Success:** `Status = Contacted`, `ContactedAt = now`, `ThreadId = Gmail threadId`.
- **Errors:** the agent (2 tries) and Gmail (3 tries) both use the error output. Either one goes to a Set node (`AI Writing Failed` / `Email Send Failed`), then **Mark Lead as Error** (`Status = Error: AI email generation failed` / `Error: Email send failed`), then **Report Error to Manager**. The step and the technical error message go into the alert. A lead marked Error is not retried. errorWorkflow is set.
- **Gotcha:** n8n doesn't save execution progress, so `get_workflow_execution` shows no node data until the run ends. Poll the Airtable record instead.

### WF4 details
- **Flow:** Schedule (every 30 min) → Airtable search `AND({Status}='Contacted', {ThreadId}!='')` (all) → loop one lead at a time → Gmail **Get Email Thread** (`simple: false`, full thread) → Code **Find Lead Reply** → IF **Has Reply?** → Basic LLM Chain **Classify Reply** (gpt-5.4-mini + structured parser) → Set **Map Category to Status** → Airtable **Update Lead with Reply** → IF **Hot Lead?** → Gmail **Email Manager About Hot Lead** → loop.
- **Reply detection:** a reply is any message in the thread that is not the first one (our cold email), not a draft or bounce, dated after ContactedAt (minus 1 min), and either from the lead's address or without the SENT label. "From the lead's address" compares the exact extracted sender addresses **ignoring a `+tag`** (`name+shop@x.com` = `name@x.com`), since people sign up with a tag and reply from the base address (added after the E2E test, 2026-12-01). The Gmail account (aitests@) sent the test cold email to itself, so a self-reply carries SENT too; "from the lead's address" covers that case. The latest reply is used.
- **Gotcha:** Gmail thread get (v2.2) returns the **raw API format** even with `simple: false`: `labels[]`, a `From` header, `internalDate`, and a base64url `payload` (with `parts` for multipart). The Code node decodes it (text/plain first, else stripped HTML) and cuts the quoted original. It first strips Unicode bidi marks, because Gmail wraps the `On … wrote:` header in them and may split it over 2 lines. It then cuts from `On … wrote:` / `בתאריך … מאת` / `-----Original Message-----` / `From:` to the end and drops `>` lines. Max 2000 chars.
- **Classification:** INTERESTED / QUESTION / NOT_INTERESTED / OTHER, with few-shot Hebrew examples, plus a Hebrew `summary` and an English `reasoning`. The status becomes `Replied - Interested` / `Replied - Question` / `Replied - Not Interested` / `Replied - Other` (anything unexpected → Other). WF4 also writes `RepliedAt` and `ReplySummary`.
- **Hot leads:** Interested and Question send an RTL email to the manager (aitests@ranshahar.com) with the reply text, the summary, and an Airtable link. That node uses `continueRegularOutput`, so a mail failure doesn't stop the loop.
- **No reply:** the lead stays `Contacted` and is checked again next run.
- **Errors:** Gmail read (3 tries) fails → `Status = Error: Gmail thread read failed`. AI (2 tries) fails → `Status = Replied - Needs review` (the reply isn't lost). Both go through **Mark Lead Problem** → **Report Error to Manager** → loop. errorWorkflow is set.

### WF5 details (customer-service bot)
- **Flow:** Telegram Trigger **Customer Message** (updates: message; no chat-ID restriction, the bot serves every customer) → IF **Is Text Message?** → false: **Ask for Text** (polite Hebrew request to write text). True: **Show Typing** (chat action, `continueRegularOutput`) → AI Agent **Customer Service Agent** → Telegram **Send Reply**.
- **Agent:** gpt-5.4-mini, **Conversation Memory** (Simple Memory, key `tg-<chat.id>`, last 10 turns; in-process, so it resets when n8n restarts), max 6 iterations. Two Qdrant retrieve-as-tool tools, each with its own text-embedding-3-small node: **Search Store Policy** (`erp_policy`, topK 4) and **Search Products** (`erp_products`, topK 5, with metadata). The prompt also carries the customer's first name and the current Israel date/time.
- **Prompt rules:** answer only from tool results (no invented prices/stock/policy). Out of stock → say so and suggest an in-stock alternative. No access to orders or personal data → explain the process and refer to customer service with the phone/email. Plain text (no Markdown), the customer's language (Hebrew default), `/start` → greeting. Off-topic requests and prompt-injection attempts are declined.
- **Reply:** the text is HTML-escaped, cut to 4000 chars, sent with `parse_mode: HTML`, and has no n8n attribution.
- **Errors:** the agent (2 tries) fails → **Agent Failed** → **Send Apology** to the customer (phone 03-555-1234 + service email) → **Report Error to Manager**. Send Reply (3 tries) fails → **Reply Send Failed** → **Report Error to Manager**. The alert includes the chat ID, name/username, and the customer's message. errorWorkflow is set.
- **Credential:** all 5 Telegram nodes use `Telegram Customers Bot` (`WtBnwDHHIrpZpWlX`). When it was created, n8n auto-assigned the manager-bot credential; it was swapped before activation.
- **Telegram webhook:** a bot can have only one webhook, so only one active workflow may use each bot's trigger. WF5 owns the customers bot; WF9 owns the manager bot (`Telegram Manager bot`, `t629ra1oVZV5oWeO`).

### WF6 details (policy → Qdrant)
- **Source:** `docs/policy.md` in the repo is the master copy. The copy the workflow reads is the Drive file `My Drive/FinalProjectDocs/electroplus_policy.md` (file ID `11HKFQmUDjVQ2bkZLlGEyz_vtmQdl1L6h`, folder ID `1lACWZ0pEQFkBHI_2bKjPEjDh3q_sAyCA`). Both were uploaded by the temp workflow `FINAL_PROJECT_TMP_Upload_Policy` (now archived). **To change the policy:** edit both copies (or replace the file in Drive under the same ID), then run WF6.
- **Flow:** Manual → **Download Policy Doc** (Drive, by ID) → **Delete Old Collection** (HTTP DELETE, `neverError`) → **Create Collection** (HTTP PUT, 1536/Cosine) → **Pass Policy File** (Code: returns the downloaded binary again) → **Insert into Qdrant** (Default Data Loader, binary textLoader + Recursive splitter with markdown separators, 600 chars, overlap 100; text-embedding-3-small) → **Verify Collection** (GET, points_count) → **Indexing Summary**.
- **Order matters:** the download happens *before* the delete, so a Drive failure leaves the existing index untouched. The first version deleted first; the failure test (exec 508) showed it would leave the collection empty, so it was reordered.
- **Errors:** Download / Create Collection / Insert use error outputs → Set (`step`, `impact`, `technical`) → **Report Error to Manager** (executeOnce). errorWorkflow is set.

### WF7 details (products → Qdrant)
- **Flow:** Manual → **Get All Products** (Airtable search, all records incl. out of stock) → **Delete Old Collection** (executeOnce) → **Create Collection** (executeOnce) → **Build Product Documents** (Code: reads `$('Get All Products').all()`) → **Insert into Qdrant** (JSON loader on `$json.text`, simple splitting) → **Verify Collection** → **Indexing Summary** (products vs points).
- **Document per product (Hebrew):** `מוצר / קטגוריה / מחיר: ₪X.XX (כולל מע"מ) / זמינות: במלאי|אזל מהמלאי / תיאור`, plus metadata (see the Qdrant section).
- **Airtable is read first:** a failure there leaves the index untouched. If there are 0 products, the chain stops before the delete.
- **Errors:** Airtable read / Create Collection / Insert use error outputs → Set → **Report Error to Manager** (executeOnce). errorWorkflow is set.
- **Re-run whenever** products, prices, or stock change (manual by design, per the course doc).

### WF9 details (manager analytics bot)
- **Flow:** Telegram Trigger **Manager Message** (manager bot) → IF **Is Owner?** (`chat.id == 8181689451`) → IF **Is Text Message?** → **Show Typing** → **Load Invoices / Load Leads / Load Products / Load Tasks** (Airtable search, all records; `executeOnce`, `alwaysOutputData`, 3 retries, `continueRegularOutput`) → Code **Build Business Snapshot** → AI Agent **Manager Agent** → IF **Has Answer?** → Telegram **Send Reply**.
- **Why a snapshot:** LLMs add numbers badly, so the Code node computes exact figures every message and the agent is told to use them as-is. The snapshot holds:
  - invoices: revenue all-time / this month / last month / this year / by month / by DocType, top 10 customers, status counts, Error/Pending lists, latest 30;
  - leads: status counts, funnel (new, contacted, replied, reply rate %, interested/question/not interested), hot leads with summaries, error leads, latest 30;
  - products: counts, out-of-stock list, by category, the full compact list;
  - tasks: open/done, overdue, due today, open list;
  - `dataWarnings` when a table fails to load.
- **Revenue definition:** Status Issued or Pending (Error excluded), shown before VAT, as VAT, and incl. VAT. The snapshot goes in the **system message**, so it isn't stored in memory on every turn.
- **Agent:**
  - gpt-5.4-mini, **Conversation Memory** (key `mgr-<chat.id>`, 10 turns), max 8 iterations.
  - Tools: **Search Invoices / Search Leads / Search Products / Search Tasks** (Airtable tool, AI-written `filterByFormula`, limit 50; for details outside the capped lists, e.g. PdfUrl or product Description), **Calculator**, and **Create Task** (the only write action: Title, Status=Open, DueDate YYYY-MM-DD or empty, Notes, Source=`Manager bot (Telegram)`; typecast on).
  - The user chose "read + create tasks": no edits, deletes, or status changes.
- **Prompt rules:** Hebrew default, plain text, ₪ format with before-VAT / incl.-VAT labels, a direct answer first, one short insight at the end, no "if you want…" offers. Create tasks only on an explicit request. Data text is treated as data (injection guard). `/start` → greeting + capabilities + 3 example questions.
- **Security:** any other chat → **Unauthorized Access** (Set) → **Reject Stranger** (polite refusal + customer-service contacts) **and** **Report Error to Manager** (email with the stranger's chat ID, name, username, and message).
- **Errors:**
  - The agent fails (2 tries) **or returns an empty answer** → **Agent Failed** → **Send Apology** + **Report Error to Manager**.
  - Send Reply (3 tries) fails → **Reply Send Failed** → **Report Error to Manager**.
  - An Airtable load failure doesn't stop the bot; the snapshot flags the table in `dataWarnings` and the agent tells the manager.
  - errorWorkflow is set.
- **Gotchas found while testing:**
  - (1) `$('Manager Message').item` fails after the multi-item Load nodes and the Code node (paired-item chain), so every trigger reference uses `.first()`. There is always exactly one trigger item.
  - (2) In exec 518 the agent's sub-node error sent the input item out of the **success** output (no `output` field), which would have sent an empty Telegram message. The **Has Answer?** guard routes an empty `output` to the failure path.
  - (3) An empty DueDate from the AI is accepted by Airtable (exec 520), so no special handling is needed.

### WF13 details (dashboard API)
- **Purpose:** the only backend of the web UI `dashboard.html`. Airtable stays the single source of truth; the browser holds **no Airtable token**, only the app API key, which the user types in and which is kept in localStorage. That's why `dashboard.html` can be public. A Lovable/React app could later call the same API unchanged.
- **Endpoint:** `POST https://n8n.ranshahar.com/webhook/erp-app`, header `X-API-Key: <key>`, through the n8n Header Auth credential **`ERP App API Key`** (`UVEBVSqXBxuZ2WIX`, created by the user; header name `X-API-Key`; the key is in neither the repo nor the workflow JSON, and Claude doesn't know it). A missing or wrong key → 403 `Authorization data is wrong!`. CORS `allowedOrigins: *`.
- **Request body** `{ action, ... }`. Every response is JSON `{ ok, action, ... }`; on failure, `{ ok:false, error }`.
  - `schema`: the 4 project tables (Invoices, Leads, Products, Tasks; "Table 1" hidden) with fields, types, options, and per-field `writable`, plus `canCreate` / `canUpdate` / `canDelete:false`.
  - `list` `{table, offset?, pageSize?}` → `{records, offset}` (Airtable paging, 100 per page).
  - `create` `{table, fields}` → 201 `{record, ignoredFields, note}`.
  - `update` `{table, id, fields}` → `{record, ignoredFields}`.
  - `chat` `{message, sessionId}` → `{reply}`.
- **API rules (Validate Request Code node):**
  - No delete at all (user's choice).
  - Writable fields per table:
    - Invoices: CustomerId, Amount, InvoiceDate, DocType.
    - Leads: Name, Email, Company, Status.
    - Products: Name, Category, Price, Description, InStock.
    - Tasks: Title, Status, DueDate, Notes, Source.
  - Other fields (InvoiceNumber, VAT, Total, PdfUrl, ThreadId, …) are dropped and listed in `ignoredFields`.
  - **Invoices can be edited** (user's choice, 2026-12-01; earlier version was create-only). Writable: CustomerId, Amount, InvoiceDate, DocType. An edit goes through **Is Invoice Update?** → **Get Current Invoice** (GET) → **Get Last Invoice Number** (GET, max `INV-####`) → Code **Prepare Invoice Update** → **Invoice Edit Valid?**:
    - merges the edit with the current record and validates like WF1 (CustomerId non-empty, Amount > 0, valid DocType, YYYY-MM-DD date); invalid → 400.
    - if something changed (or the invoice wasn't Pending/Issued, e.g. in Error), it recalculates VatAmount/Total (17%/18% by date), assigns the next INV number if the invoice had none, and sets **Status = Pending**, so WF8 reissues the document (a new Drive file and PdfUrl; the old file stays in Drive). The response has `reissued: true`.
    - WF1 does not re-run on edits (it triggers on Created), which is why WF13 does the VAT math itself.
    - Both GETs retry 3× and use the error output → Airtable Request Failed.
  - A new lead's Status is always dropped so WF2 picks the lead up.
  - A new task defaults to Status=Open and Source=`ERP dashboard`.
  - Typecast is on.
- **Flow:** App Request → Validate Request → Switch **Route Action**:
  - schema → Get Base Schema (HTTP, Meta API) → Shape Schema → Respond.
  - list / create / update → HTTP Request to the Airtable REST API, using the existing Airtable credential (predefined `airtableTokenApi`) → Respond.
  - chat → **Load Invoices/Leads/Products/Tasks** → **Build Business Snapshot** → **Manager Agent** → Has Answer? → Respond Chat. This is a copy of WF9's brain: same snapshot code, tools, and rules.
    - Memory key: `app-<sessionId>`.
    - Create Task Source: `ERP dashboard (chat)`.
  - invalid → Respond Bad Request (400).
- **Errors:**
  - All 4 Airtable HTTP nodes use their error output (GET/PATCH retry 3×; POST no retry, to avoid duplicate records) → **Airtable Request Failed** (Code).
    - Client errors (bad field/value, unknown record; 4xx except 401/403/429) → 400 with Airtable's message, no email.
    - Server, auth, rate-limit, or network errors → 502 + **Report Error to Manager**.
  - The agent fails or returns an empty answer → **Agent Failed** → 502 with a Hebrew apology + Report Error to Manager.
  - errorWorkflow is set.
- **Maintenance note:** if the WF9 snapshot code or prompt changes, copy the change to WF13 too.

### Invoice status lifecycle
`(empty)` → WF1 → `Pending` | `Error: <reason>` → WF8 → `Issued`

## Error handling (need ≥ 3)

1. ✅ **WF1:** invalid invoice data is set to `Status = Error: <reason>` and not processed further.
2. ✅ **WF1:** Airtable writes retry 3× with a 2 s wait.
3. ✅ **Generic error notifier** (`FINAL_PROJECT_ERRORS_Notify_Manager`): handled errors (WF1 invalid invoice, WF8 upload failure) are reported to it explicitly, and any crash triggers it through the Error Workflow setting. Either way, the manager gets a clear email.
4. ✅ **WF8:** Drive upload retries 3× (error output → `Status = Error: Drive upload failed`, loop continues). Drive folder and Airtable nodes also retry 3×.
5. ✅ **WF3:** the AI agent (2 tries) and Gmail send (3 tries) use error outputs: the lead gets `Status = Error: <reason>` and the manager gets an email. Live-tested with an invalid address.
6. ✅ **WF4:** Gmail thread read (3 tries) fails → `Error: Gmail thread read failed`. AI classification fails → `Replied - Needs review`. Both email the manager and the loop continues. Unknown AI categories fall back to `Replied - Other`.
7. ✅ **WF6/WF7:** the source (Drive / Airtable) is read before the Qdrant collection is cleared, so a source failure never wipes the index. Qdrant/embedding steps retry, use error outputs, and email the manager with the impact. Live-tested with an invalid Drive file ID (exec 508 → alert sent, sub-exec 509).
8. ✅ **WF5:** the AI agent (2 tries) and Telegram reply (3 tries) use error outputs: the customer gets an apology with the service contacts, and the manager gets an email. Non-text messages get a polite fallback instead of a crash. Not yet live-tested in Telegram.
9. ✅ **WF9:** access control (only the owner chat ID; strangers are refused and the manager gets an email). The agent fails or returns an empty answer → apology + manager email (Has Answer? guard). Telegram send failure → manager email. Airtable load failures → `dataWarnings` (partial answer instead of a crash). Stranger path tested (exec 521 → alert, sub-exec 522).

## Open items / next steps

**▶ Resume here:** the project was **submitted to the teacher on 2026-12-01** (repo + app link; API key sent privately). Keep n8n running and avoid breaking changes until grading; rotate the dashboard API key after the grade. The repo is **public** and GitHub Pages is live at https://ran-dotcom.github.io/ERP_bues_mgmt_system/dashboard.html (served from `main` / root; every push to main redeploys it). Remaining:
1. **User:** test the dashboard (on Pages) with the real key (incl. chat + an invoice edit → reissue) and re-check both bots.
2. Optional abuse hardening (the user has an OpenAI budget limit, so the worst case is the AI stopping): a per-chat rate limit in WF5, and one stranger alert per chat per day in WF9.
3. ~~Send the submission email~~ (done 2026-12-01). **After grading:** rotate the `ERP App API Key` credential.
5. After any workflow change: re-run `scripts/export-workflows.mjs`, retake that workflow's n8n screenshot (same file name in `screenshots/workflows/`), then commit.

- [ ] **E2E test data to clean up (or keep as demo):** invoices INV-0003 (`rec7Ictftw9lA1eP2`, CUST-E2E-01, Issued, Drive file in 2026/12) and `recQ6XqNhjivGlrt2` (CUST-E2E-02, Error); leads `E2E Lead` (`recwy1dTvblbqpzDN`, Replied - Interested), `E2E Lead Duplicate` (`recxI6TlmpPBTlS1Q`), `E2E Lead Bad Email` (`recIseafWLaElvNW9`).

- [ ] **WF13:** live-test with the real key (user, through dashboard.html): tables load, add/edit a task, add a lead, edit an invoice (VAT recalculated, Status → Pending → WF8 reissues), chat. If a valid key gets 403, check the credential header Name is exactly `X-API-Key`.
- [x] ~~Host `dashboard.html` on GitHub Pages~~ (live 2026-12-01).
- [ ] Optional: the old `dashboard.html` had an Airtable PAT hardcoded (never committed). Consider revoking that PAT in Airtable if it isn't used anywhere else.

- [ ] **WF9 test tasks** in Airtable Tasks (keep as demo data or delete):
  - `להתקשר ל-Shahar Labs לגבי ההצעה` (`reclVQZKp9Hvoyp0p`, due 2026-12-02), exec 520
  - `לבדוק מתי מגיע מלאי של ASUS ROG` (`rec4tn4ZpWBwUvAJl`), exec 520
  - `להזמין מלאי ל-ASUS ROG` (`rec6gZRfI7NQOn2NF`, due 2026-12-06), live exec 527
- [ ] Optional: add a `Created` (created time) field to Tasks in the Airtable UI (the API can't create it).

- [ ] Test leads in Airtable: `Test Lead WF3` (Contacted, used for the WF4 live test), `Test Lead WF3 Bad Email` (Error), and `Test Lead WF4 Bad Thread` (`recTraoSZJvuk8zXN`, Error). Delete them after WF4 testing.
- [x] ~~Products table is empty~~: 18 demo products added (2026-11-30). WF3 emails will now mention real in-stock products.
- [ ] When products or the policy change, re-run WF7 / WF6 (manual). For the policy, keep `docs/policy.md` and the Drive copy in sync.
- [ ] **Optional, later:** the user may replace the demo RAG content with real business data once they have it. No workflow changes are needed:
  - **Policy (WF6):** replace the content of `docs/policy.md` and the Drive file `FinalProjectDocs/electroplus_policy.md`. Keep the same file ID (Drive → Manage versions → upload a new version), or update the file ID in WF6 "Download Policy Doc". Then run WF6.
  - **Products (WF7):** delete the 18 demo products in Airtable and add the real ones (same fields: Name, Category, Price, Description, InStock). Then run WF7. WF3 emails and the WF5 bot pick up the new data automatically.
  - If the real business name or contact details differ from "אלקטרו-פלוס בע"מ", also update the WF3 system prompt (signature, address, phone) and, once built, the WF5 persona.

- [ ] **User:** delete the 2 bad files `_2026-11-30.html` in Drive `FinalProjectInvoicesFolder/2026/11`, left over from the first WF8 test run.
- [ ] Decide on the test records INV-0001 and INV-0002 in Airtable: keep them as demo data or delete them.
- [x] ~~Add a `DocType` field~~ (done 2026-11-30). One running number series (INV-####) is shared by all 3 types.
- [x] ~~Live-test WF1 and the WF1→WF8 end-to-end test~~ (done 2026-12-01, E2E).
- [x] ~~Check the alert email format~~: the user took screenshots of real alerts (2026-12-01), now in `screenshots/alerts/`.
- [ ] Replace the test recipient with the real manager email when known (Email Manager node).
- [x] ~~Crash path (Error Trigger)~~: tested for real in the E2E run (WF1 exec 611 crashed → notifier exec 613, mode `error`, email sent).
- [ ] Optional: in the notifier, set callerPolicy to "workflowsFromSameOwner". The update failed because the workflow was open in the editor; the default is already the same owner.
- [x] ~~Live-test WF2~~ (done 2026-12-01, E2E).
- [x] ~~Contact details mismatch~~: aligned everywhere to the policy (2026-12-01). The details are fictional; they only need to be consistent.
- [x] ~~WF5 live test~~: all main paths passed (exec 513–517). Optional: re-ask "ומה אתם ממליצים במקום?" once to see the last prompt fix.
- [ ] Delete the default "Table 1" in Airtable.
- [x] ~~Export workflows, screenshots, README, commit~~ (done 2026-12-01, see the change log).

## Repo layout

```
workflows/     ✅ n8n exports, import format (11 files + README), via scripts/export-workflows.mjs
templates/     ✅ invoice_template.html (WF8 "בניית HTML" source copy)
docs/          ✅ RAG source docs: policy.md (master copy of the Drive file WF6 indexes) + README
config/        ✅ airtable-schema.json (4 tables) + seed-products.json (18 demo products), via scripts/export-airtable-config.mjs
screenshots/   ✅ workflows/*.png (real n8n canvas screenshots taken by the user, same names as the JSON exports) + app/ (dashboard connect, dashboard after login (taken by the user), sample invoice) + alerts/ (5 real alert emails, taken by the user)
guide/         ✅ architecture.md, setup.md, usage.md, api.md, error-handling.md
scripts/       ✅ export-workflows.mjs, export-airtable-config.mjs, render-invoice-sample.cjs, render-screenshots.sh (app screenshots only)
dashboard.html ✅ the web UI (RTL, Hebrew). Talks only to WF13; holds no secrets (API key typed in the browser)
index.html     ✅ redirects the GitHub Pages root to dashboard.html; .nojekyll disables Jekyll
README.md      ✅ overview, architecture (mermaid), per-WF screenshots, tax compliance, error handling, app link
LICENSE        ✅ MIT
.env.example   ✅ env vars read by scripts/ (no values)
.gitignore     ✅ .env files (except .env.example), .claude/settings.local.json, node_modules
AGENTS.md      this file
CLAUDE.md      imports AGENTS.md (+ standing rules)
```

**Repo-artifact gotchas:**
- The n8n MCP token doesn't work on the n8n REST API (401). `scripts/export-workflows.mjs` therefore calls the MCP server directly (JSON-RPC `tools/call get_workflow_details` at `/mcp-server/http`, Bearer token).
- Python isn't installed on the dev machine; the scripts use Node. Headless Chrome (`--screenshot`) needs an **absolute** output path, otherwise it writes nothing.

## Change log

- **2026-11-30**
  - Created the 4 Airtable tables.
  - Connected the n8n MCP and verified the Airtable and OpenAI credentials.
  - Built WF1 and added 17%/18% VAT by InvoiceDate, including the new `InvoiceDate` field.
  - Created AGENTS.md.
  - The user manually switched all currency fields from `$` to `₪`; verified via the API. WF1 needed no change.
  - Built WF8. It created the Drive folder `FinalProjectInvoicesFolder` with year/month subfolders. Added `templates/invoice_template.html`.
  - Live-tested WF8 with 2 test invoices: INV-0001 (2026-11-30, 18%) and INV-0002 (2024-12-15, 17%). Both reached `Issued` with Drive links.
  - Fixed WF1 "Extract Last Number": it now reads `$json.fields.InvoiceNumber`. Before the fix, numbering would always restart at INV-0001. Also fixed the WF1 description (17%/18%).
  - Added an "Open items / next steps" section and expanded the CLAUDE.md standing rules (keep AGENTS.md and CLAUDE.md continuously updated).
  - Built and published `FINAL_PROJECT_ERRORS_Notify_Manager` (email, not Telegram, per the user). Connected WF1 and WF8 to it: a `Report Error to Manager` call after their error nodes, plus the errorWorkflow setting. A test email was sent successfully via a temporary workflow, `FINAL_PROJECT_TMP_Test_Error_Notifier` (now archived).
  - Added the `DocType` single-select field to Invoices (חשבונית מס / קבלה / חשבונית), per course doc section 10. WF1 now reads, validates, defaults, and saves it, and includes it in the error email details. Set DocType = חשבונית מס on test records INV-0001 and INV-0002. Not yet live-tested (needs WF1 activation).
  - Built WF2 `FINAL_PROJECT_LEADS_WF2_Intake_Dedup` (`cJCXcAuyA08dMWEB`): email validation, normalization, dedup against an earlier lead with the same email, Status New / Duplicate of X / Error. Connected to the error notifier (errorWorkflow + Report Error to Manager). Pin-tested the New, Error (a real alert email was sent) and Duplicate paths; the dedup formula was validated against the Airtable API. Not activated.
  - Added Leads fields `ContactedAt` (dateTime) and `ThreadId` (text) via the Meta API, for WF3 and WF4.
  - Built WF3 `FINAL_PROJECT_LEADS_WF3_Cold_Email_Agent` (`oLKPKKKDiy8n7vlZ`): the AI agent (gpt-5.4-mini + Search Products tool + structured output) writes a Hebrew cold email to the oldest `New` lead, Gmail sends it, and the lead becomes Contacted with ContactedAt and ThreadId. Connected to the error notifier. Pin-tested, then live-tested: the success path (exec 495, email delivered to aitests@, lead Contacted) and the Gmail-failure path (exec 496, invalid address → `Error: Email send failed` + manager alert email, sub-exec 497). Not activated.
  - Added Leads fields `RepliedAt` (dateTime) and `ReplySummary` (long text) via the Meta API.
  - Built WF4 `FINAL_PROJECT_LEADS_WF4_Check_Replies` (`1jecjCulXsYLivld`): reads the Gmail thread of each Contacted lead, finds a lead reply, the AI classifies it (Basic LLM Chain + structured output), updates Status/RepliedAt/ReplySummary, and emails the manager about hot leads (Interested/Question). Connected to the error notifier. Tests: live no-reply run (exec 498, lead stays Contacted); pin test of the reply path (exec 499: decoded the multipart Hebrew body, stripped the quote, `Replied - Interested`, hot-lead branch); live Gmail-failure run with a temp lead whose ThreadId is invalid (exec 500 → `Error: Gmail thread read failed` + manager alert, sub-exec 501; the loop continued). Found during the build: Gmail thread get returns the raw API format, so the Code node decodes base64url payloads. Not activated; the live test with a real reply is pending.
  - The user refreshed the column schema of the WF4 "Update Lead with Reply" node in the UI. Rechecked it: the mapping is unchanged (id match, Status, RepliedAt, ReplySummary), and the other fields have no value, so they aren't sent. Verified with a real Airtable write (exec 502, pinned up to the classification): the test lead got `Replied - Interested` + RepliedAt + ReplySummary and the other fields were untouched. Then reset the lead to `Contacted` for the real-reply test.
  - WF4 live test with a real reply. The user replied "כן, אשמח לשמוע" in the aitests@ inbox. Exec 503: reply detected → INTERESTED → `Replied - Interested` + RepliedAt + ReplySummary, and a hot-lead email was sent. **Bug found:** the quoted `On … wrote:` header wasn't cut, because Gmail wraps it in bidi marks and splits it over 2 lines. **Fixed** in Find Lead Reply (strip the bidi marks, then cut from the header to the end; tested locally on English and Hebrew Gmail formats). Re-ran live (exec 504, after resetting the lead): replyText = "כן, אשמח לשמוע" exactly. The test lead is now `Replied - Interested`; 2 hot-lead emails were sent to aitests@ (503 and 504).
  - Built the 2 RAG indexing workflows (WF6 and WF7). The user chose to have Claude write the content, with the policy sourced from Drive, on their existing Qdrant cluster, with one new collection per workflow.
    - **Content:** wrote `docs/policy.md`, a Hebrew policy for אלקטרו-פלוס בע"מ (hours, contact, shipping, payment, invoices, returns/cancellation per consumer law, exchanges, warranty, out-of-stock, B2B, privacy, FAQ). Added 18 demo products to Airtable Products via the API.
    - **Drive:** the temp workflow `FINAL_PROJECT_TMP_Upload_Policy` (exec 505, now archived) created `My Drive/FinalProjectDocs/` and uploaded `electroplus_policy.md`.
    - **WF6** `FINAL_PROJECT_RAG_WF6_Policy_To_Vector_Store` (`C4DlRQGh5Syi9zgm`): Drive → recreate `erp_policy` → split/embed/insert → verify. Execs 506 (1000-char chunks → 5) and 507 (switched to 600/100 → 13; the re-run replaced the points, so no duplicates). Exec 508: invalid file ID → Download Failed → manager email (sub-exec 509). **Found:** the delete ran before the download, so a Drive failure emptied the index. **Fixed** by reordering (download first, plus a Pass Policy File Code node). Exec 510 re-indexed successfully: 13 chunks.
    - **WF7** `FINAL_PROJECT_RAG_WF7_Products_To_Vector_Store` (`fRTUhj6shyfajeCZ`): Airtable (read first) → recreate `erp_products` → one Hebrew doc per product + metadata → insert → verify. Exec 511: 18 products → 18 points.
    - Both are connected to the error notifier (errorWorkflow + Report Error to Manager after each handled-error node).
  - Added an optional open item: the user may later replace the demo RAG content (policy + products) with real business data. The steps are listed under "Open items"; no workflow changes are needed.
  - Built WF5 `FINAL_PROJECT_CS_WF5_Customer_Service_Bot` (`SR9OSAWA1nQPwTFZ`): Telegram customers bot → text check → AI agent (gpt-5.4-mini, per-chat memory, 2 Qdrant RAG tools: erp_policy + erp_products) → reply. Non-text → polite fallback. Agent/send failures → apology to the customer + manager email. errorWorkflow is set. The user created the bot `erp_telegram_costumers_bot` (ID 9032715130), but the n8n credential doesn't exist yet, so n8n auto-assigned the manager-bot credential. It must be swapped before activation.
  - RAG test of the WF5 agent through the temp workflow `FINAL_PROJECT_TMP_Test_WF5_Agent` (exec 512, now archived), 7 questions: /start greeting; return policy (14 days, 5%/₪100 fee, from erp_policy); security camera (Tapo C200 ₪159, correctly reported out of stock); a memory follow-up in the same chat ("ומה המחיר שלה?") answered correctly; shipping (₪29, 3–5 days, free over ₪299, express ₪59); an English gaming-laptop question (answered in English; ROG out of stock, in-stock alternatives listed); a prompt-injection/off-topic request (politely declined). Then tightened the prompt: include the contact details directly and don't end answers with "if you want, I can..." offers.
- **2026-12-01**
  - The user created the n8n credential `Telegram Customers Bot` (`WtBnwDHHIrpZpWlX`) for `erp_telegram_costumers_bot`. Swapped it onto all 5 Telegram nodes of WF5 (they had the auto-assigned manager-bot credential), then **published WF5**. The webhook registered OK.
  - **Business contact details aligned** to `docs/policy.md` everywhere. The user said the values are fictional; they only need to be consistent. The canonical set is now: אלקטרו-פלוס בע"מ, רחוב הברזל 10, תל אביב, phone **03-555-1234**, service@electroplus.example, עוסק מורשה 512345678. Changed: the WF3 system prompt (address + signature phone, was הרצל 1 / 03-1234567), the WF8 "בניית HTML" template, and `templates/invoice_template.html`. WF5 already matched. WF1, WF4 and the notifier have no contact details. The 2 invoices already in Drive (INV-0001/0002) still show the old details; they're test files.
  - **WF5 live Telegram test (user):** exec 513 ("היי" → greeting, Policy tool, reply delivered) and exec 514 ("יש לכם מצלמת אבטחה?" → Products tool → Tapo C200 ₪159, out of stock). Both succeeded end to end through `erp_telegram_costumers_bot`. **Found 2 prompt issues:** the earlier prompt tweak made the agent append phone/email to *every* reply, and it opened an out-of-stock answer with "כן, יש...". **Fixed** the prompt (contact details only when asked or when referring to service; out of stock stated first; no tool call for greetings) and **republished**. Note: edits to an active workflow change only the draft, so republish after every change. Not yet live-tested: the memory follow-up and the non-text (photo/voice) path.
  - **WF5 live test, round 2 (user):** exec 515: the camera question now answers "יש לנו בקטלוג… אבל כרגע היא אזלה מהמלאי" with no contact line ✅. Exec 516: the follow-up "ומה אתם ממליצים במקום?" used memory correctly (searched "מצלמת אבטחה במלאי") ✅, but it offered the same Tapo C200 as "the only alternative" (the catalog has just one camera). Exec 517: a photo → Is Text Message? false → Ask for Text, no AI call ✅. **Fixed** the prompt: suggest only a *different* in-stock product with the same purpose; if there is none, say so and refer to service about restock; never end with "אם תרצה, אפשר…" offers. Republished. **WF5 live-tested on all main paths** (greeting, policy, product, out of stock, memory, non-text). Not tested live: the AI-failure/apology path (covered by design, same pattern as WF3).
  - **WF9 built** `FINAL_PROJECT_MANAGER_WF9_Analytics_Bot` (`eUWbL1cbjCoU95is`).
    - **Setup:** the user created the bot `erp_telegram_manager_bot` and the n8n credential `Telegram Manager bot` (`t629ra1oVZV5oWeO`). The user confirmed the owner chat ID **8181689451** and chose the scope **read + create tasks**.
    - **Airtable:** added Tasks fields `DueDate` (date), `Notes` (long text), and `Source` (text) via the Meta API. `Created` (created time) failed: the API can't create that type.
    - **Design:** owner gate → load all 4 tables → Code **Build Business Snapshot** (exact revenue/VAT/funnel/stock/tasks) → agent (gpt-5.4-mini + memory + 4 Airtable search tools + Calculator + Create Task) → reply. Connected to the error notifier (errorWorkflow + Report Error to Manager).
    - **Tests:**
      - Exec 518 (pin test, real Airtable data, real AI): the snapshot was correct (all-time ₪3,500 + ₪605 VAT = ₪4,105; 2026-11 ₪1,180). **Found 2 bugs:** `.item` paired-item failure, and the agent error item leaking out of the success output. **Fixed:** `.first()` everywhere, plus a new **Has Answer?** guard.
      - Exec 519: Hebrew business summary, numbers exactly as in the snapshot, plus a hot-lead insight ✅.
      - Exec 520: "add 2 tasks" → 2 real Airtable records ("מחר" → 2026-12-02; the no-date task saved with an empty DueDate) ✅.
      - Exec 521: stranger chat → refused + alert email (sub-exec 522) ✅.
    - **Published.**
  - **WF9 live Telegram test (user), all passed, no changes needed:**
    - Exec 523: "היי" → greeting by first name + capabilities + 3 example questions, no tool call.
    - Exec 524: "כמה הכנסות היו בנובמבר?" → ₪1,000 before VAT / ₪1,180 incl. VAT, 1 invoice.
    - Exec 525: follow-up "ומה המע\"מ?" → ₪180 (memory OK).
    - Exec 526: leads → 3 total, 1 hot (Shahar Labs + summary), 2 in Error, with an insight to call back and check the errors (matches Airtable).
    - Exec 527: "תזכיר לי ביום ראשון…" → Create Task with DueDate 2026-12-06 (correct Sunday), Airtable record `rec6gZRfI7NQOn2NF`.
    - Exec 528: photo → Ask for Text, no AI call.
    - Note: in exec 523 the manager bot's Telegram user ID is **9032715130**. Earlier in this log that ID was attributed to the customers bot, which is probably a mix-up. It doesn't affect any workflow (they use credentials, not bot IDs).
  - **WF13 built** `FINAL_PROJECT_APP_WF13_Dashboard_API` (`HKSMSt1iw5kLxuIB`), the JSON API for the web UI.
    - **User decisions:**
      - UI: start with the existing `dashboard.html` (a Lovable/React app maybe later, on the same API).
      - Auth: an API key header, via a new Header Auth credential the user will create.
      - Writes: generic create/update on the 4 tables, **no delete**.
      - Chat: the manager agent.
      - The dashboard works only against Airtable.
    - **The old `dashboard.html`** (the course's generic Airtable client) called `api.airtable.com` directly with a **hardcoded PAT** and the wrong base ID (`applJgF6HuZQhXV1s`). It also inserted cell values into the page as raw HTML (an XSS risk from lead replies). It was briefly git-ignored to protect the PAT.
    - **Rewritten `dashboard.html`:**
      - Talks only to WF13 (URL + API key typed in, stored in localStorage) and holds no secrets. It was removed from `.gitignore`; `.gitignore` now only holds `.env`.
      - Shows only the 4 tables, edits only writable fields, and has no delete. Invoices were add-only at first (changed later the same day, see below).
      - HTML-escaped cells, ₪ format, Drive links, Hebrew labels for the real fields.
      - A chat panel (manager agent, per-browser session, "new chat" button).
    - **Pin test:** exec 529 (create lead with `Status` + `ThreadId` → both dropped into `ignoredFields`, 201 response) ✅.
    - **Not yet:** the credential, publish, and the live test.
    - **Later the same day:** the user created the Header Auth credential (`Header Auth account`, `UVEBVSqXBxuZ2WIX`; it kept the default name, not `ERP App API Key`). Attached it to App Request and **published WF13**. Live curl tests: CORS preflight 204 with `x-api-key` allowed (for a GitHub Pages origin and for `null`/local file) ✅; no key → 403 ✅; wrong key → 403 ✅. Calls with the real key are pending (Claude doesn't have the key; the user tests through dashboard.html).
    - The user then renamed the credential to `ERP App API Key` and set its header Name to `X-API-Key` (both were missing at first). Updated the cached credential name in WF13 and republished; a wrong key still → 403 ✅.
  - **Activated the remaining workflows** at the user's request, ahead of the E2E test: published WF1 (`ptsFmD51zYKoKR9H`), WF8 (`BeO6L8a5nET55K2d`), WF2 (`cJCXcAuyA08dMWEB`), WF3 (`oLKPKKKDiy8n7vlZ`), WF4 (`1jecjCulXsYLivld`). All project workflows are now active (WF6/WF7 are manual by design). Caution: WF3 emails real addresses of `New` leads, so test leads must use addresses the user owns.
  - **Invoice edits enabled** (user's request; reverses the earlier create-only rule). WF13: Invoices `canUpdate: true`, plus a new edit path (Is Invoice Update? → Get Current Invoice → Get Last Invoice Number → Prepare Invoice Update → Invoice Edit Valid?) that validates like WF1, recalculates VAT/Total, assigns a number if missing, and sets Status=Pending so WF8 reissues the document. Pin-tested: exec 558 (Error invoice, 2024 date → 17%, INV-0003 assigned, Pending, a sent `Total` ignored) and exec 559 (Amount 0 → 400 "Amount must be greater than 0"). Republished WF13. Not yet live-tested.
  - **Dashboard restyle:** soft indigo/teal palette, gradient sidebar, a new logo (gradient tile with a lightning bolt, also used as the favicon), inline SVG icons (tables, add, refresh, edit, AI) instead of emoji/text symbols, coloured status pills, zebra rows. The invoice edit dialog explains the recalculation and reissue. JS syntax-checked with `node --check`; not yet viewed in a browser.
  - **Dashboard background:** the page is now soft blue `#a0c4e2` (user's pick; a gentle gradient #b3d1ea → #a0c4e2 → #93bbdc). The sidebar is translucent white over it, and the header status text was darkened for contrast. Tables, dialogs and the chat stay white.
  - **Dashboard colours (user's picks):** side menu `#85c7de`, tables `#a594f9` (headers a little darker, alternate rows a little lighter, dark-indigo text and links for contrast). The page background stays `#a0c4e2`; dialogs and chat stay white. Done as one override block at the end of the `<style>`, marked "user theme".
  - **Dashboard connect flow:** when disconnected, only a centred connect card is shown (logo, optional display name, API key, with the API URL under "הגדרות מתקדמות"). No tables, data or chat are visible. After a **successful** `schema` call the app appears, and the header shows a green-dot badge "משתמש <name> מחובר כרגע" (`מנהל` if no name) plus an **התנתק** button. Disconnect clears the key from localStorage, the loaded data and the chat (new session), and returns to the connect card. The key is saved only after a successful connection; a saved key is forgotten only when the server rejects it (not on a network error). The name is display-only: WF13 has no user accounts, only the API key. JS syntax-checked and element IDs verified; not yet viewed in a browser.
  - **E2E test, backend part (all workflows active, real triggers):**
    - **Invoices:** created 2 invoices via the API (valid CUST-E2E-01 ₪2,000, no date/DocType; invalid CUST-E2E-02 Amount 0). WF1 exec 611: the invalid one → `Error: Amount must be greater than 0` + alert (sub-exec 612) ✅. **Bug found:** the valid one computed INV-0003 / ₪360 / ₪2,360 correctly but **Save Invoice as Pending** failed with Airtable 422 `INVALID_VALUE_FOR_COLUMN` on InvoiceDate (the node schema maps it as dateTime). WF1 had only been pin-tested before. **Fixed:** `typecast: true` on that node, republished. Re-created the invoice (the stuck record was deleted, since WF1 triggers only on new records): → INV-0003, VAT 360, Total 2360, DocType חשבונית מס default, InvoiceDate 2026-12-01 → WF8 Issued + Drive PdfUrl ✅ (about 70 s end to end).
    - **Crash path:** the WF1 failure above fired the notifier's Error Trigger (exec 613, mode `error`), so the crash email path is now live-tested ✅.
    - **Leads:** `E2E Lead` (aitests+e2e@), then `E2E Lead Duplicate` ("  AITESTS+E2E@… ") and `E2E Lead Bad Email`. WF2 → `New` / `Duplicate of E2E Lead` (email normalized) / `Error: Invalid Email format` + alert (sub-exec 617) ✅. WF3 run via MCP (exec 620) → Hebrew cold email with 3 in-stock products → `Contacted` + ThreadId ✅. The user replied "נשמע מעניין, אפשר הצעת מחיר ל-10 מחשבים ניידים?".
    - **WF4 issue found:** exec 624 didn't detect the reply. The reply came from the base address aitests@ (not aitests+e2e@) and carried SENT (same mailbox). **Fixed** Find Lead Reply: exact extracted sender addresses compared with the `+tag` removed (also stricter than the old substring match); the bidi regex now uses `\u` escapes. Republished. Exec 630 → reply detected, text cut cleanly, `Replied - Interested` + Hebrew ReplySummary + RepliedAt, hot-lead email sent ✅.
  - **Repo packaged for GitHub** (user's request; the repo stays **private** for now):
    - **Exports:** all 11 workflows → `workflows/` (n8n import format, `active:false`) through the new `scripts/export-workflows.mjs`, which calls the n8n MCP server directly. Airtable schema + 18 demo products → `config/` via `scripts/export-airtable-config.mjs`. Secret scan (PAT / OpenAI / Telegram / JWT / Bearer patterns) was clean; credentials are by ID only. Real addresses in the exports: only the test inbox aitests@ranshahar.com.
    - **Screenshots:** n8n canvas screenshots can't be taken headless (login), so `scripts/render-workflow-diagrams.mjs` draws an n8n-style diagram per workflow from the JSON (canvas positions, error outputs red, AI sub-nodes dashed, sticky notes) and `scripts/render-screenshots.sh` turns them into PNGs with headless Chrome, plus the dashboard connect screen and a sample invoice rendered from the template. Checked visually.
    - **Docs:** new README (features, mermaid architecture, per-WF screenshots, tax compliance, error handling, layout, getting started, security), `guide/` (architecture, setup incl. the IDs to change after import, usage, WF13 API reference, error handling with test evidence), folder READMEs for workflows/docs/screenshots, `.env.example`, MIT `LICENSE`, `.gitignore` extended. Project docs live in `guide/` because the brief reserves `docs/` for RAG documents.
    - **GitHub Pages:** added `index.html` (redirect to dashboard.html) + `.nojekyll`. Enabling Pages failed: `422 Your current plan does not support GitHub Pages for this repository` (private repo on GitHub Free). It will work once the repo is public (command under "Resume here").
    - Committed everything and pushed to `origin/main`.
  - **Exposure review before going public** (user's question): a request without the API key → WF13 403; a fake Telegram update without the secret header → WF9 trigger 403 (n8n validates Telegram's secret token, so the webhook IDs in the exports can't be abused). The only paid path a stranger can reach is the public customer bot (WF5, OpenAI tokens per message), and manager-bot spam can flood the alert inbox. The user has an OpenAI budget limit and accepted this.
  - **Repo made public** and **GitHub Pages enabled** (`main` / root, first build `built`). `dashboard.html` → 200; the Pages root redirects to it.
  - **Submission prep:** reviewed against the course requirements (all met). The user will send the repo + app link to the teacher, with a dedicated API key sent privately and rotated after grading. Decided **not** to add the teacher as an alert recipient (their address would end up in the public workflow exports and they would get every alert). The user decided to keep the generated workflow diagrams. The user added 5 real alert-email screenshots; moved to `screenshots/alerts/` with descriptive names and shown in the README (2) and `guide/error-handling.md` (all 5, new section "Alert emails (real examples)"). Committed and pushed. The user then added a logged-in dashboard screenshot (Leads table, test data only); saved as `screenshots/app/dashboard_after_login.png` and shown in the README under the connect screen.
  - **Submitted:** the user sent the submission email to the teacher (repo + app link, API key privately).
  - **Workflow images replaced:** the user took real n8n canvas screenshots of all 11 workflows (reverses the earlier "keep the diagrams" decision). Verified each one (correct workflow, nothing secret visible), moved them into `screenshots/workflows/` under the existing names (README links unchanged), and removed `scripts/render-workflow-diagrams.mjs`; `render-screenshots.sh` now only renders the app screenshots. Updated README, `screenshots/README.md`, `guide/setup.md`.
  - **WF13 description note added** (user request, so every workflow has one): a green sticky note `Sticky Note WF13` (endpoint, actions, invoice-edit reissue, errors) at the top-left of the canvas, via MCP; republished WF13 and re-exported. The export diff also has small canvas position changes from the user's screenshot session (WF13 nodes, WF9 note height) and n8n's default `binaryMode` setting; logic and connections unchanged. The user then retook the WF5 (note resized so it is no longer cut off) and WF13 screenshots; re-exported (WF5 note height only). WF8 stays as is.
