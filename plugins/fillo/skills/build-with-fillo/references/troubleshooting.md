# Troubleshooting

| Symptom | Next step |
| --- | --- |
| Agent connection unavailable | Check ordinary CLI authorization with `fillo whoami --json`; log in if needed and target the same project and form. |
| Embed returns 404 | Check the actual ID, API origin, and published status. |
| Draft changed during edit or publication | Pull the current draft. Reconcile the requested change and review the combined revision before publishing. |
| Old app renders different questions | Replace the old JSX or schema-sync placement with the published form ID from Share. See [migration](https://fillo.so/docs/authoring). |
| Context missing from answers | Read the response's context. Prefill and schema answers belong to declared fields. |
| File question cannot publish or accept an upload | Inspect the chosen destination, connection, folder, and reported setup action. Verify a browser upload end to end. |
| Delivery is pending or failed | Inspect the specific response's delivery status, destination, and retry details. Confirm the recipient before redelivery. |
