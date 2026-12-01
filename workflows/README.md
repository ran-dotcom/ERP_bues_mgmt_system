# n8n workflow exports

Import-ready JSON (n8n → *Import from File*). Imported workflows start **inactive**. Credentials are referenced by ID and name only, so re-select your own credentials after importing. See [guide/setup.md](../guide/setup.md) for the import order and the IDs to change.

| File | n8n name | Nodes |
|---|---|---|
| `ERRORS_Notify_Manager.json` | FINAL_PROJECT_ERRORS_Notify_Manager | 6 |
| `WF01_Invoices_Validate_VAT.json` | FINAL_PROJECT_INVOICES_WF1_Validate_VAT | 11 |
| `WF02_Leads_Intake_Dedup.json` | FINAL_PROJECT_LEADS_WF2_Intake_Dedup | 11 |
| `WF03_Leads_Cold_Email_Agent.json` | FINAL_PROJECT_LEADS_WF3_Cold_Email_Agent | 13 |
| `WF04_Leads_Check_Replies.json` | FINAL_PROJECT_LEADS_WF4_Check_Replies | 18 |
| `WF05_CS_Customer_Service_Bot.json` | FINAL_PROJECT_CS_WF5_Customer_Service_Bot | 17 |
| `WF06_RAG_Policy_To_Vector_Store.json` | FINAL_PROJECT_RAG_WF6_Policy_To_Vector_Store | 16 |
| `WF07_RAG_Products_To_Vector_Store.json` | FINAL_PROJECT_RAG_WF7_Products_To_Vector_Store | 15 |
| `WF08_Invoices_Generate_Invoice_Doc.json` | FINAL_PROJECT_INVOICES_WF8_Generate_Invoice_Doc | 22 |
| `WF09_Manager_Analytics_Bot.json` | FINAL_PROJECT_MANAGER_WF9_Analytics_Bot | 28 |
| `WF13_App_Dashboard_API.json` | FINAL_PROJECT_APP_WF13_Dashboard_API | 40 |

Node counts include sticky notes. Every workflow except WF13 has a sticky note that explains it on the canvas.

To regenerate these files from the live instance, run `node scripts/export-workflows.mjs` (see [setup](../guide/setup.md#maintenance-scripts)).
