# Architecture

## Principles

- **Airtable is the single source of truth.** Every workflow reads and writes Airtable, and no state is kept anywhere else (except the chat memory and the vector index, which can be rebuilt).
- **Status-driven pipelines.** Workflows hand off work by setting a plain-text `Status` that the next workflow polls for: `Pending` → WF8, `New` → WF3, `Contacted` → WF4. Each step can be re-run and inspected in Airtable.
- **One record per iteration.** Loops process one item at a time, so one bad record never blocks the rest.
- **Exact numbers come from code, words from the AI.** The manager agent receives a snapshot computed in a Code node and is told to use it as-is. LLMs are bad at adding numbers.
- **Least privilege for AI tools.** The customer bot can only search. The manager agent can search and create tasks, but can't edit or delete.
- **No secrets in the browser.** The dashboard only knows an API key for one n8n webhook, never the Airtable token.

## Data model

Base `ERP mgmt project` (full schema: [`config/airtable-schema.json`](../config/airtable-schema.json)).

| Table | Key fields | Written by |
|---|---|---|
| **Invoices** | InvoiceNumber, CustomerId, Amount, VatAmount, Total, InvoiceDate, DocType, Status, PdfUrl, Created | user / dashboard → WF1 → WF8; edits via WF13 |
| **Leads** | Name, Email, Company, Status, ContactedAt, ThreadId, RepliedAt, ReplySummary, Created | user / dashboard → WF2 → WF3 → WF4 |
| **Products** | Name, Category, Price (incl. VAT), Description, InStock | user / dashboard; indexed by WF7 |
| **Tasks** | Title, Status (Open/Done), DueDate, Notes, Source | manager agent (WF9 / WF13 chat), dashboard |

Relations are text keys (`CustomerId = CUST-0001`), not Airtable linked records. That keeps the API payloads flat and easy for the AI to filter.

## Status lifecycles

**Invoice:** `(empty)` → WF1 → `Pending` | `Error: <reason>` → WF8 → `Issued`. An edit in the dashboard (WF13) sets the invoice back to `Pending`, and WF8 reissues it.

**Lead:** `(empty)` → WF2 → `New` | `Duplicate of X` | `Error: <reason>` → WF3 → `Contacted` | `Error: …` → WF4 → `Replied - Interested` | `Replied - Question` | `Replied - Not Interested` | `Replied - Other` | `Replied - Needs review` | `Error: Gmail thread read failed`.

## AI components

| Component | Type | Model | Tools / context |
|---|---|---|---|
| WF3 cold-email writer | Agent + structured output `{subject, bodyHtml}` | gpt-5.4-mini | Search Products (in stock only) |
| WF4 reply classifier | LLM chain + structured output `{category, summary, reasoning}` | gpt-5.4-mini | few-shot Hebrew examples |
| WF5 customer service | Agent + window memory (10 turns, per chat) | gpt-5.4-mini | Qdrant `erp_policy` (top 4), `erp_products` (top 5) |
| WF9 / WF13 manager analyst | Agent + window memory (per chat / session) | gpt-5.4-mini | business snapshot in the system prompt; Search Invoices / Leads / Products / Tasks (Airtable formulas), Calculator, Create Task |
| WF6 / WF7 indexing | Embeddings | text-embedding-3-small (1536-dim) | policy: recursive splitter 600 / 100 overlap; products: one document per product + metadata |

## RAG

- **Sources:** [`docs/policy.md`](../docs/policy.md) (Drive copy) → `erp_policy`; the Airtable Products table → `erp_products`.
- **Re-indexing** is manual (per the course brief). WF6/WF7 download the source, then drop and recreate the collection, then insert, then verify the point count. Because the source is read first, a failed download leaves the old index in place.
- **Payload keys** are `content` / `metadata` (the n8n defaults), so the WF5 retrieval tools read what WF6/WF7 wrote.

## Documents

WF8 fills [`templates/invoice_template.html`](../templates/invoice_template.html), a Hebrew RTL template in ₪ with the VAT rate by date and the document type as the title. It uploads the result to `Drive/FinalProjectInvoicesFolder/YYYY/MM/INV-####_YYYY-MM-DD.html`. Each folder level is found by an exact query or created, so no folder IDs are hardcoded. PDF export is done through Google Docs, per the course brief.

## Design decisions

| Decision | Why |
|---|---|
| Polling triggers on `Created` | Airtable has no native push webhook in n8n's trigger. Polling every minute is simple and reliable. |
| WF13 recalculates VAT itself on invoice edits | WF1 triggers only on new records (Created). Re-triggering it on edits would need a second field and could loop. |
| The snapshot goes in the system message | It is rebuilt on every message and isn't stored in memory, so the agent always sees fresh data. |
| `.first()` instead of `.item` after multi-item nodes | After the 4 Load nodes the paired-item chain breaks, and there is always exactly one trigger item. |
| Generic Header Auth instead of user accounts | Single-manager business; the key can be rotated in one n8n credential. |
| Email (not Telegram) for alerts | The user's choice. It also keeps the manager bot for conversation only. |
