# Screenshots

| Folder | Content |
|---|---|
| `workflows/` | One diagram per n8n workflow |
| `app/` | The dashboard connect screen, the dashboard after login (Leads table), and a sample generated invoice |
| `alerts/` | Real alert emails from the error notifier (handled errors + a crash), taken manually from the alert inbox |

The workflow diagrams are **generated from the exported JSON** by [`scripts/render-workflow-diagrams.mjs`](../scripts/render-workflow-diagrams.mjs). They use the node positions, connections, error outputs (red), AI sub-nodes (dashed purple), and sticky notes, so they match the layout of the n8n canvas.

To regenerate everything after a workflow or template change:

```bash
bash scripts/render-screenshots.sh   # needs Chrome; set CHROME=/path/to/chrome if it isn't in the default Windows location
```

Real n8n canvas screenshots can replace the diagrams: save them under the same file names in `workflows/`.
