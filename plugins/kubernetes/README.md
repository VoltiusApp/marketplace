# Kubernetes (Voltius plugin)

See the pods of the cluster that `kubectl` reaches on the active SSH host, or on this computer for a
local terminal: status, readiness, restarts and age, grouped by namespace. Follow a container's
logs, open a shell in it, or delete a pod. On desktop it lives in the session side panel; on a phone
it is in the terminal's Panels sheet.

The plugin uses the host's own `kubectl` and kubeconfig. It never reads or stores credentials and
talks to no cluster directly.

## How it works

Every command runs through `api.host` (permission `host:exec`), except the shell, which is typed into
a terminal tab (`sessions:write`, `terminal:write`). These are the only commands it sends:

| When | Command |
|------|---------|
| Panel opens | `kubectl config current-context` |
| Every 5 s while the list is shown, after the previous answer | `kubectl get pods --all-namespaces --output=json --request-timeout=15s` |
| The same, when the account may not list pods cluster-wide (`Forbidden`) | `kubectl get pods --output=json --request-timeout=15s` (the context's namespace) |
| Logs | `kubectl logs --follow --tail=200 --namespace=<ns> <pod> --container=<c>` |
| Logs before the last restart | `kubectl logs --previous --tail=200 --namespace=<ns> <pod> --container=<c>` |
| Shell | `kubectl exec -it --namespace=<ns> <pod> --container=<c> -- sh -c "command -v bash >/dev/null && exec bash \|\| exec sh"` |
| Delete pod (after confirming) | `kubectl delete pod --namespace=<ns> <pod> --wait=false` |

- Namespace, pod and container names are checked against the Kubernetes name rules (lowercase
  letters, digits and `-`, plus `.` in pod names) before they go into a command, and anything else
  is refused. That is
  why they need no quoting, and the same command line works in sh, bash, zsh, fish, cmd and PowerShell.
- The shell opens in a new tab to the same host for an SSH session. For a local terminal the plugin
  API can't open a tab, so the command is typed into that terminal, after the panel shows it and asks.
- Polling pauses while the window is hidden, never overlaps, and shows only the newest answer.
- Deleting a pod is the only change the plugin makes, and it asks first. A pod that a Deployment or
  another controller owns is replaced by a new one.

## Requirements

- Voltius 0.76.0 or later.
- `kubectl` on the host's `PATH`, with a current context.

## Develop

```sh
npm run build      # bundles src/ into index.js
npm run typecheck
npm test
```
