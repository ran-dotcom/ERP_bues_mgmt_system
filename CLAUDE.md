@AGENTS.md

## Standing rules for Claude in this repo

- **Keep AGENTS.md continuously up to date.** In the same turn as any change to workflows, Airtable schema, credentials, Drive structure, or repo files, update AGENTS.md: "Workflows — status", the relevant details, "Open items / next steps", and "Change log". Also update it when a bug is found or fixed, or a test is run. Treat this as part of finishing the task, not a separate step.
- Update this CLAUDE.md too when a new standing rule or preference comes up.
- Build incrementally: one workflow at a time, a quick test after each, and a full end-to-end test at the end.
- Name every n8n workflow `FINAL_PROJECT_<AREA>_<detail>`.
- Every new workflow must be connected to the error notifier (`FINAL_PROJECT_ERRORS_Notify_Manager`, `k4V1DVp2z7NisXXS`). Set `errorWorkflow` to it, and add an Execute Sub-workflow node `Report Error to Manager` after each handled-error node. Error alerts go by **email**, not Telegram.
- Temporary test workflows: name them `FINAL_PROJECT_TMP_*` and archive them after the test.
- The repo will be public. Never commit tokens, `.env` files, or `dashboard.html` with a PAT. Commit or push only when asked.
