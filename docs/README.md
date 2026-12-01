# RAG documents

The documents here feed the customer-service bot's knowledge base (WF5).

| File | Indexed by | Qdrant collection |
|---|---|---|
| [`policy.md`](policy.md): store policy in Hebrew (hours, contact, shipping, payment, invoices, returns and cancellations, warranty, B2B, privacy, FAQ) | WF6 | `erp_policy` |

The product catalog is the second knowledge source. It lives in the Airtable Products table, not in a file, and WF7 indexes it into `erp_products`. A snapshot of the demo catalog is in [`config/seed-products.json`](../config/seed-products.json).

`policy.md` is the master copy. WF6 reads its copy in Google Drive (`FinalProjectDocs/electroplus_policy.md`). After you edit the policy, update the Drive file as well and run WF6.

The business and all its details are fictional.

Project documentation (architecture, setup, and so on) is in [`guide/`](../guide), not in this folder.
