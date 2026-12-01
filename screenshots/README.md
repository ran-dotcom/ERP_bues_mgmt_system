# Screenshots

| Folder | Content |
|---|---|
| `workflows/` | One screenshot of the n8n canvas per workflow (file names match `workflows/*.json`) |
| `app/` | The dashboard connect screen, the dashboard after login (Leads table), and a sample generated invoice |
| `alerts/` | Real alert emails from the error notifier (handled errors + a crash), taken manually from the alert inbox |

The workflow screenshots are **real screenshots of the n8n editor**, taken manually. After a workflow change, take a new screenshot and save it under the same file name in `workflows/`.

To regenerate the dashboard connect screen and the sample invoice after a dashboard or template change:

```bash
bash scripts/render-screenshots.sh   # needs Chrome; set CHROME=/path/to/chrome if it isn't in the default Windows location
```
