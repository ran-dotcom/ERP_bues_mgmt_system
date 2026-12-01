# Error handling

The course brief requires at least 3 error-handling mechanisms. The project has 9, and each one was tested (execution numbers are from the project's n8n instance).

## The central notifier

`FINAL_PROJECT_ERRORS_Notify_Manager` has two entry points:

- **Reported Error** (Execute Workflow Trigger): workflows call it from their error paths through a `Report Error to Manager` node. It takes the inputs `workflowName, step, errorMessage, recordId, recordUrl, details`. The calling node uses *continue on error*, so a mail failure never breaks the caller.
- **Workflow Crashed** (Error Trigger): every project workflow names this workflow as its *Error Workflow*. Any unhandled crash in a production run sends an email with the failing node, the message, and an execution link.

Both send a Hebrew RTL email to the manager through Gmail, with 3 retries.

## Mechanisms

| # | Where | Mechanism | Tested |
|---|---|---|---|
| 1 | WF1 | Invalid invoice (no CustomerId, Amount ≤ 0, bad DocType) → `Status = Error: <reason>`, not processed further, manager email | E2E, exec 611 → alert 612 |
| 2 | WF1, all Airtable writes | Retry 3× with a 2 s wait | by design |
| 3 | All workflows | Central notifier: handled errors + crash Error Trigger → email | crash path live, exec 613 |
| 4 | WF8 | Drive upload retries 3×. If it still fails, `Status = Error: Drive upload failed` and the loop continues with the next invoice | by design |
| 5 | WF3 | The AI agent (2 tries) and Gmail send (3 tries) use error outputs: the lead gets `Error: AI email generation failed` / `Error: Email send failed` + email | exec 496 (invalid address) → alert 497 |
| 6 | WF4 | Gmail read fails → `Error: Gmail thread read failed`. AI fails → `Replied - Needs review` (the reply is kept). Unknown categories → `Replied - Other`. The loop continues | exec 500 → alert 501 |
| 7 | WF6 / WF7 | The source (Drive / Airtable) is read **before** the Qdrant collection is cleared, so a failed read never empties the index. Qdrant and embedding steps retry and report the impact | exec 508 → alert 509 (this test found and fixed the original delete-first order) |
| 8 | WF5 | AI failure → apology to the customer with the service contacts + manager email. Send failure → manager email. Non-text messages get a polite fallback | non-text path live, exec 517 |
| 9 | WF9 / WF13 | Access control (owner chat ID / API key). An empty AI answer is treated as a failure (`Has Answer?` guard). Airtable load failures become `dataWarnings` in the snapshot instead of a crash. WF13 separates client errors (400, no email) from server errors (502 + email) | stranger path exec 521 → alert 522 |

## Alert emails (real examples)

Screenshots from the alert inbox, taken during testing. Each email has a Hebrew RTL table (workflow, step, error, record, time), a link to open the record or execution, and the technical details.

**Handled error, WF1 (Amount ≤ 0):** E2E exec 611 → alert 612.

![WF1 Amount 0](../screenshots/alerts/wf1-amount-zero.png)

**Handled error, WF1 (missing CustomerId):** pin test.

![WF1 missing CustomerId](../screenshots/alerts/wf1-missing-customerid.png)

**Handled error, WF2 (invalid lead email):** E2E, alert 617.

![WF2 invalid email](../screenshots/alerts/wf2-invalid-email-e2e.png)

**Handled error, WF2 (invalid lead email):** earlier pin test.

![WF2 invalid email, pin test](../screenshots/alerts/wf2-invalid-email.png)

**Crash, WF1 (Error Trigger, unhandled Airtable 422):** exec 611 → notifier exec 613. This crash led to the `typecast` fix listed below.

![WF1 crash](../screenshots/alerts/wf1-crash-error-trigger.png)

## Validation rules

- **Invoices:** CustomerId must be non-empty, Amount must be > 0, and DocType must be one of the 3 types (empty → חשבונית מס). The date must be YYYY-MM-DD.
- **Leads:** the email must be present and in a valid format. It is normalized (trimmed, lowercased) before the duplicate check.
- **Dashboard API:** only known actions and tables are accepted, record IDs must match `rec` + 14 characters, fields are whitelisted per table, there is no delete, and chat messages are capped at 2,000 characters.

## Bugs found by testing (and fixed)

- WF1 numbering read the wrong path from Airtable search results, so every invoice would have got `INV-0001`.
- WF1 `Save Invoice as Pending` was rejected by Airtable (422) on InvoiceDate; fixed with `typecast: true`.
- WF4 didn't cut the quoted `On … wrote:` header, because Gmail wraps it in Unicode bidi marks.
- WF4 missed replies sent from the base address of a `+tag` address; addresses are now compared without the tag.
- WF6 cleared the index before downloading the source.
- WF9 could send an empty Telegram message when an AI sub-node failed; the `Has Answer?` guard now catches this.
