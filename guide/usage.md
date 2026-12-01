# Usage

How each user works with the system day to day.

## Web dashboard

**URL:** https://ran-dotcom.github.io/ERP_bues_mgmt_system/dashboard.html (or open `dashboard.html` locally)

1. **Connect:** enter a display name (optional) and the **API key**, then click *התחבר*. The API URL is under *הגדרות מתקדמות*. The key is saved in this browser only after a successful connection.
2. **Tables:** choose Invoices, Leads, Products, or Tasks from the side menu. You can:
   - view the rows and filter them with the *סינון שורות* box (*טען עוד* loads the next page). Drive links open the invoice document;
   - **add** a record with *רשומה חדשה*;
   - **edit** a record with the pencil icon. Only the fields the API allows can be edited; system fields are read-only.
   - Deleting is not possible from the dashboard, on purpose.
3. **Invoice edit:** changing the amount, date, customer, or document type recalculates the VAT and sets the invoice back to `Pending`. Within about a minute, WF8 issues a new document and the link changes.
4. **AI chat:** *עוזר AI* opens the chat panel, which connects to the manager agent. Ask about revenue, VAT, leads, stock, or tasks, or ask it to add a task. *שיחה חדשה* starts a new conversation.
5. **Disconnect:** *התנתק* forgets the key and clears the data from the page.

## Manager bot (Telegram)

Open the manager bot and type in Hebrew or English. Only the owner's chat is answered; other users are refused, and the manager gets an email about the attempt.

Example questions:
- "כמה הכנסות היו בנובמבר?" (revenue before VAT, VAT, and total incl. VAT)
- "מי הלקוחות הגדולים השנה?"
- "מה מצב הלידים? יש לידים חמים?"
- "אילו מוצרים אזלו מהמלאי?"
- "תזכיר לי ביום ראשון להזמין מלאי" (creates a task with a due date)

The bot can read all the data and create tasks. It can't edit or delete records.

## Customer bot (Telegram)

Public, for customers. It answers questions about products, prices, stock, shipping, returns, warranty, and store hours from the store policy and the product catalog. For orders and personal data it refers the customer to customer service. Photos and voice messages get a polite request to write text.

## Back-office flows (automatic)

### Invoices
Add an invoice in Airtable or the dashboard with **CustomerId** and **Amount** (and optionally InvoiceDate and DocType). Then:

```
(empty) ──WF1──▶ Pending ──WF8──▶ Issued (PdfUrl = Drive link)
          └────▶ Error: <reason>  (+ email to the manager)
```

To get a PDF, open the document in Drive with Google Docs and choose *File → Download → PDF*.

### Leads
Add a lead with **Name**, **Email**, and **Company**. Then:

```
(empty) ─WF2─▶ New ─WF3 (cold email)─▶ Contacted ─WF4 (reply)─▶ Replied - Interested / Question / Not Interested / Other
        ├────▶ Duplicate of <name>
        └────▶ Error: <reason>
```

Interested and Question replies send the manager an email with the reply text and an AI summary.

### Updating the bot's knowledge
- **Policy:** edit `docs/policy.md` and its Drive copy, then run **WF6** in n8n.
- **Products:** edit them in Airtable or the dashboard, then run **WF7**.

## Alerts

Every error reaches the manager's inbox as a Hebrew email with the workflow, the step, the error, the record, and a link to the execution.
