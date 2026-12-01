# ERP-AI — AI-powered ERP for a small Israeli business

An AI-driven ERP for **אלקטרו-פלוס בע"מ (Electro-Plus Ltd)**, a fictional Israeli electronics store. It was built as the final project of an AI course (John Bryce).

The system issues Israeli tax documents with the correct VAT, runs a sales funnel with AI cold emails and reply classification, answers customers on Telegram with RAG, and gives the manager an AI analyst on Telegram and in a web dashboard. Airtable is the single source of truth, and all the logic runs in **n8n**.

**▶ App (web dashboard):** https://ran-dotcom.github.io/ERP_bues_mgmt_system/dashboard.html
The dashboard needs an API key to connect; see [Usage](guide/usage.md#web-dashboard).

![Dashboard connect screen](screenshots/app/dashboard_connect.png)

After logging in (example: the Leads table, with status pills, the AI assistant button, and the connected-user badge):

![Dashboard after login](screenshots/app/dashboard_after_login.png)

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Workflows](#workflows) (with screenshots)
- [Israeli tax compliance](#israeli-tax-compliance)
- [Error handling](#error-handling)
- [Repository layout](#repository-layout)
- [Getting started](#getting-started)
- [Security](#security)
- Detailed docs: [architecture](guide/architecture.md) · [setup](guide/setup.md) · [usage](guide/usage.md) · [dashboard API](guide/api.md) · [error handling](guide/error-handling.md)

## Features

| Area | What it does |
|---|---|
| 🧾 **Invoices** | Validates every new invoice, assigns a running number (`INV-0001`…), calculates VAT by date (17% / 18%), and supports 3 document types (tax invoice, receipt, invoice). It then generates a Hebrew RTL document, files it in Google Drive by year and month, and writes the link back to Airtable. |
| 🎯 **Leads & sales** | Lead intake validates and normalizes each lead and filters duplicates. An **AI sales agent** writes a personal Hebrew cold email using real in-stock products. An **AI classifier** reads the replies (interested / question / not interested / other), summarizes them in Hebrew, and emails the manager about hot leads. |
| 💬 **Customer service bot** | A Telegram bot for customers. It is an AI agent with **RAG** over the store policy and the product catalog (Qdrant), remembers each chat, handles out-of-stock items, and refuses off-topic requests and prompt injection. |
| 📊 **Manager analytics bot** | A private Telegram bot, restricted to the owner's chat ID. Before every answer it computes an exact business snapshot (revenue, VAT, sales funnel, stock, tasks), so the AI never does arithmetic on its own. It can also create tasks and reminders. |
| 🖥️ **Web dashboard** | An RTL dashboard for browsing and editing the 4 tables, plus a manager-AI chat. It talks only to an n8n webhook API protected by an API key, so the page holds no secrets. |
| 🚨 **Error notifier** | One shared workflow emails the manager a clear Hebrew alert for every handled error and every crash, from every workflow. |

## Architecture

```mermaid
flowchart LR
  subgraph Users
    M[Manager]
    C[Customers]
    L[Leads]
  end
  subgraph Channels
    TG1[Telegram<br/>manager bot]
    TG2[Telegram<br/>customers bot]
    DASH[dashboard.html<br/>GitHub Pages]
    GM[Gmail]
  end
  subgraph n8n["n8n (self-hosted)"]
    INV[WF1 Validate + VAT<br/>WF8 Invoice document]
    LEAD[WF2 Intake/Dedup<br/>WF3 Cold email agent<br/>WF4 Reply classifier]
    CS[WF5 Customer-service agent]
    MGR[WF9 Manager agent]
    API[WF13 Dashboard API]
    RAG[WF6/WF7 Indexing]
    ERR[Error notifier]
  end
  AT[(Airtable<br/>single source of truth)]
  QD[(Qdrant<br/>vector store)]
  GD[(Google Drive<br/>documents)]
  AI{{OpenAI<br/>gpt-5.4-mini<br/>embeddings}}

  M --- TG1 --> MGR
  M --- DASH --> API
  C --- TG2 --> CS
  L <--> GM <--> LEAD
  INV <--> AT
  INV --> GD
  LEAD <--> AT
  MGR <--> AT
  API <--> AT
  CS --> QD
  RAG --> QD
  RAG --> AT
  RAG --> GD
  CS & MGR & LEAD & API -.-> AI
  INV & LEAD & CS & MGR & API & RAG -. errors .-> ERR --> GM
```

| Layer | Technology |
|---|---|
| Data | **Airtable**: tables Invoices, Leads, Products, Tasks ([schema](config/airtable-schema.json)) |
| Automation / backend | **n8n**, self-hosted: 11 workflows ([exports](workflows/)) |
| AI | **OpenAI** `gpt-5.4-mini` (agents, classification) and `text-embedding-3-small` (RAG) |
| Vector store | **Qdrant Cloud**: collections `erp_policy` and `erp_products` |
| Channels | 2 **Telegram** bots, **Gmail**, **Google Drive** |
| UI | [`dashboard.html`](dashboard.html): a single static file served by GitHub Pages |

See [guide/architecture.md](guide/architecture.md) for the data model, status lifecycles, and design decisions.

## Workflows

Workflow numbers follow the course brief. Each diagram below is drawn from the exported JSON with the node layout of the n8n canvas ([how](screenshots/README.md)).

| # | Workflow | Trigger | Export |
|---|---|---|---|
| 1 | Validate invoice, running number, VAT | Airtable, new invoice (every minute) | [WF01](workflows/WF01_Invoices_Validate_VAT.json) |
| 2 | Lead intake + duplicate filtering | Airtable, new lead (every minute) | [WF02](workflows/WF02_Leads_Intake_Dedup.json) |
| 3 | AI sales agent: cold email | Every 3 hours | [WF03](workflows/WF03_Leads_Cold_Email_Agent.json) |
| 4 | AI sales agent: check and classify replies | Every 30 minutes | [WF04](workflows/WF04_Leads_Check_Replies.json) |
| 5 | Customer-service bot (RAG) | Telegram customers bot | [WF05](workflows/WF05_CS_Customer_Service_Bot.json) |
| 6 | Store policy → vector store | Manual | [WF06](workflows/WF06_RAG_Policy_To_Vector_Store.json) |
| 7 | Products → vector store | Manual | [WF07](workflows/WF07_RAG_Products_To_Vector_Store.json) |
| 8 | Generate invoice document → Drive | Every minute (Status = Pending) | [WF08](workflows/WF08_Invoices_Generate_Invoice_Doc.json) |
| 9 | Manager analytics bot | Telegram manager bot | [WF09](workflows/WF09_Manager_Analytics_Bot.json) |
| 13 | Dashboard API (read / write / chat) | Webhook `POST /webhook/erp-app` | [WF13](workflows/WF13_App_Dashboard_API.json) |
| — | Error notifier → manager email | Sub-workflow call + Error Trigger | [ERRORS](workflows/ERRORS_Notify_Manager.json) |

### WF1: Validate invoice, running number, VAT
Checks CustomerId, Amount > 0 and DocType. It assigns the next `INV-####` number, applies 17% or 18% VAT according to the invoice date, and sets Status to `Pending`. Invalid data gets `Error: <reason>` and an email to the manager.
![WF1](screenshots/workflows/WF01_Invoices_Validate_VAT.png)

### WF8: Generate invoice document
Picks up `Pending` invoices one at a time and fills a Hebrew RTL [HTML template](templates/invoice_template.html). It files the document under `Drive/FinalProjectInvoicesFolder/YYYY/MM/`, creating folders as needed, writes `PdfUrl`, and sets Status to `Issued`.
![WF8](screenshots/workflows/WF08_Invoices_Generate_Invoice_Doc.png)

<details><summary>Sample generated document</summary>

![Sample invoice](screenshots/app/invoice_sample.png)
</details>

### WF2: Lead intake and duplicate filtering
Trims names, lowercases emails, and validates the email format. The first lead with a given email wins; later ones get `Duplicate of <name>` and are kept, not deleted.
![WF2](screenshots/workflows/WF02_Leads_Intake_Dedup.png)

### WF3: AI cold email agent
Takes the oldest `New` lead. An AI agent with a product-search tool writes a short Hebrew email that mentions only real, in-stock products. Gmail sends it, and the agent saves the thread ID for WF4.
![WF3](screenshots/workflows/WF03_Leads_Cold_Email_Agent.png)

### WF4: Check replies and classify
Reads each contacted lead's Gmail thread, decodes the reply, and strips the quoted text. An LLM classifies the reply and writes a Hebrew summary. Hot leads (interested or question) trigger an email to the manager.
![WF4](screenshots/workflows/WF04_Leads_Check_Replies.png)

### WF5: Customer-service bot (RAG)
A Telegram agent with per-chat memory and two Qdrant retrieval tools: store policy and products. It answers only from retrieved content. If the AI fails, the customer gets an apology with the service contacts and the manager gets an email.
![WF5](screenshots/workflows/WF05_CS_Customer_Service_Bot.png)

### WF6 / WF7: Indexing into the vector store
WF6 reads [`docs/policy.md`](docs/policy.md) (its Drive copy), splits it into chunks, and embeds them into `erp_policy`. WF7 builds one document per product from Airtable and indexes it into `erp_products`. Both read the source **before** clearing the collection, so a failed read never wipes the index.
![WF6](screenshots/workflows/WF06_RAG_Policy_To_Vector_Store.png)
![WF7](screenshots/workflows/WF07_RAG_Products_To_Vector_Store.png)

### WF9: Manager analytics bot
Only the owner's chat is answered; strangers are refused and reported. The bot loads all 4 tables and computes an exact business snapshot in code. An AI agent with Airtable search tools, a calculator, and a Create Task tool answers in Hebrew.
![WF9](screenshots/workflows/WF09_Manager_Analytics_Bot.png)

### WF13: Dashboard API
The only backend of the web dashboard. Actions: `schema`, `list`, `create`, `update`, and `chat`. It enforces per-table writable fields and offers no delete. An invoice edit recalculates the VAT and reissues the document through WF8. See the [API reference](guide/api.md).
![WF13](screenshots/workflows/WF13_App_Dashboard_API.png)

### Error notifier
A single workflow with two entry points: errors reported by other workflows, and crashes caught by the Error Trigger. Either way, the manager gets a Hebrew RTL email.
![Error notifier](screenshots/workflows/ERRORS_Notify_Manager.png)

## Israeli tax compliance

- **VAT:** 18% for documents dated from 01/01/2025, 17% before that. The rate comes from `InvoiceDate` (or the creation date). WF1 applies it on creation, and WF13 applies it on dashboard edits.
- **Running document numbers:** `INV-0001`, `INV-0002`, … Each new number is the highest existing one + 1, a number is never reused, and an existing number is kept.
- **Document types:** חשבונית מס (tax invoice), קבלה (receipt) and חשבונית (invoice), printed as the document title. All types share one number series.
- **Amounts** are in ₪, shown as before VAT, VAT, and total incl. VAT. Business details (עוסק מורשה, address, phone) appear on every document.

## Error handling

The course requires at least 3 error-handling mechanisms; the project has 9. Highlights:

1. **Validation with error statuses:** bad invoice or lead data gets `Status = Error: <reason>` instead of moving on.
2. **Retries:** Airtable, Gmail, Drive, Telegram, and AI nodes retry 2–3 times with a wait between tries.
3. **Central error notifier:** every handled error and every crash, in every workflow, sends the manager a Hebrew email with the workflow, step, record, and an execution link.
4. **Graceful degradation:** a failed AI classification keeps the lead as `Replied - Needs review`. A failed Drive upload marks the invoice and the loop continues. A failed Airtable load in WF9 still produces an answer, with a data warning.
5. **Safe re-indexing:** the RAG source is read before the vector collection is cleared.
6. **Access control:** the manager bot answers only the owner's chat ID, and the dashboard API requires an API key.

Real alert emails from the E2E test (more in [guide/error-handling.md](guide/error-handling.md#alert-emails-real-examples)):

| Handled error: invalid invoice (WF1) | Crash: Error Trigger (WF1) |
|---|---|
| ![WF1 handled error alert](screenshots/alerts/wf1-amount-zero.png) | ![WF1 crash alert](screenshots/alerts/wf1-crash-error-trigger.png) |

Full list and test evidence: [guide/error-handling.md](guide/error-handling.md).

## Repository layout

```
workflows/     n8n workflow exports (import-ready JSON), one file per workflow
templates/     invoice_template.html: the Hebrew RTL invoice template used by WF8
docs/          documents fed into RAG (policy.md → Qdrant erp_policy)
config/        Airtable schema + demo product catalog (seed data)
screenshots/   workflow diagrams and app screenshots used in this README
guide/         project documentation (architecture, setup, usage, API, error handling)
scripts/       maintenance scripts: export workflows / Airtable config, regenerate screenshots
dashboard.html the web app (static, no secrets), served by GitHub Pages
index.html     redirects the Pages root to dashboard.html
AGENTS.md      detailed build log and context for AI coding agents (status, decisions, test runs)
```

## Getting started

To run your own copy (Airtable base, n8n, credentials, bots, Qdrant), follow **[guide/setup.md](guide/setup.md)**.
In short:

1. Create the Airtable base from [`config/airtable-schema.json`](config/airtable-schema.json) and load [`config/seed-products.json`](config/seed-products.json).
2. Create the n8n credentials (Airtable, OpenAI, Gmail, Google Drive, 2× Telegram, Qdrant, Header Auth).
3. Import the [workflows](workflows/), starting with the error notifier, and re-point the IDs listed in the setup guide.
4. Upload `docs/policy.md` to Drive, then run WF6 and WF7 once.
5. Publish the workflows and open `dashboard.html` with your API key.

## Security

- No secrets are in the repo. n8n workflow exports reference credentials **by ID only**; the keys stay inside n8n.
- The dashboard holds no Airtable token. It calls one n8n webhook with an API key that the user types in, and the key is stored only in that browser.
- The API allows writes only to whitelisted fields, has no delete, and HTML-escapes all data shown in the UI (lead replies are untrusted input).
- The AI agents treat record content as data, not instructions (prompt-injection guard). The customer bot declines off-topic requests.
- See [`.env.example`](.env.example) for the environment variables the maintenance scripts read.

## License

[MIT](LICENSE). The business, people, and data in this project are fictional.
