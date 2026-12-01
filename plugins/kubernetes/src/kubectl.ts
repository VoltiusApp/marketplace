// Every command this plugin sends, and the parsing of what kubectl prints back.
//
// Names reach the command line unquoted, so they must be valid Kubernetes names
// (lowercase letters, digits, '-' and, for pods, '.'). That keeps every command
// identical in sh, bash, zsh, fish, cmd and PowerShell, with nothing any of them
// would expand.

/** DNS-1123 label: namespace and container names. */
const LABEL = /^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/;
/** DNS-1123 subdomain: pod names. */
const SUBDOMAIN = /^[a-z0-9]([-a-z0-9.]{0,251}[a-z0-9])?$/;

export function isLabel(value: string): boolean {
  return LABEL.test(value);
}

export function isPodName(value: string): boolean {
  return SUBDOMAIN.test(value);
}

function checked(value: string, valid: (v: string) => boolean): string {
  if (!valid(value)) throw new Error(`Not a Kubernetes name: ${JSON.stringify(value)}`);
  return value;
}

const ns = (v: string) => checked(v, isLabel);
const pod = (v: string) => checked(v, isPodName);
const container = (v: string) => checked(v, isLabel);

export const CONTEXT_COMMAND = "kubectl config current-context";

/** Every namespace, or only the context's own when the account may not list pods cluster-wide. */
export function podsCommand(scope: "cluster" | "context"): string {
  const where = scope === "cluster" ? " --all-namespaces" : "";
  return `kubectl get pods${where} --output=json --request-timeout=15s`;
}

export function logsCommand(namespace: string, podName: string, name: string, tail: number, previous = false): string {
  const lines = Math.max(0, Math.min(10_000, Math.floor(tail)));
  const follow = previous ? "--previous" : "--follow";
  return `kubectl logs ${follow} --tail=${lines} --namespace=${ns(namespace)} ${pod(podName)} --container=${container(name)}`;
}

/** Opens bash where the image has it, sh otherwise. The script is one double-quoted
 *  argument with no `$`, backtick, `%`, `!` or `^`, so no shell on the way expands it. */
export function shellCommand(namespace: string, podName: string, name: string): string {
  return `kubectl exec -it --namespace=${ns(namespace)} ${pod(podName)} --container=${container(name)} -- sh -c "command -v bash >/dev/null && exec bash || exec sh"`;
}

export function deleteCommand(namespace: string, podName: string): string {
  return `kubectl delete pod --namespace=${ns(namespace)} ${pod(podName)} --wait=false`;
}

export interface Pod {
  namespace: string;
  name: string;
  /** What `kubectl get pods` shows in STATUS. */
  status: string;
  tone: "ok" | "pending" | "bad" | "done";
  ready: number;
  total: number;
  restarts: number;
  createdAt: string | null;
  node: string | null;
  containers: string[];
  initContainers: string[];
}

interface ContainerStatus {
  name?: string;
  ready?: boolean;
  restartCount?: number;
  state?: {
    waiting?: { reason?: string };
    running?: Record<string, unknown>;
    terminated?: { reason?: string; exitCode?: number; signal?: number };
  };
}

interface RawPod {
  metadata?: { name?: string; namespace?: string; creationTimestamp?: string; deletionTimestamp?: string };
  spec?: { nodeName?: string; containers?: { name?: string }[]; initContainers?: { name?: string }[] };
  status?: { phase?: string; reason?: string; containerStatuses?: ContainerStatus[]; initContainerStatuses?: ContainerStatus[] };
}

function exitReason(t: { exitCode?: number; signal?: number }, prefix: string): string {
  return t.signal ? `${prefix}Signal:${t.signal}` : `${prefix}ExitCode:${t.exitCode ?? 0}`;
}

/** STATUS, READY and RESTARTS the way kubectl's pod printer derives them. */
function summarize(raw: RawPod, initTotal: number): { status: string; ready: number; restarts: number } {
  let status = raw.status?.reason || raw.status?.phase || "Unknown";
  let restarts = 0;
  let ready = 0;
  let initializing = false;

  const inits = raw.status?.initContainerStatuses ?? [];
  for (let i = 0; i < inits.length; i++) {
    const c = inits[i];
    restarts += c.restartCount ?? 0;
    const term = c.state?.terminated;
    const waiting = c.state?.waiting;
    if (term && (term.exitCode ?? 0) === 0 && !term.signal) continue;
    initializing = true;
    if (term) status = term.reason ? `Init:${term.reason}` : exitReason(term, "Init:");
    else if (waiting?.reason && waiting.reason !== "PodInitializing") status = `Init:${waiting.reason}`;
    else status = `Init:${i}/${initTotal}`;
    break;
  }

  if (!initializing) {
    restarts = 0;
    let running = false;
    const containers = raw.status?.containerStatuses ?? [];
    for (let i = containers.length - 1; i >= 0; i--) {
      const c = containers[i];
      restarts += c.restartCount ?? 0;
      const term = c.state?.terminated;
      if (c.state?.waiting?.reason) status = c.state.waiting.reason;
      else if (term?.reason) status = term.reason;
      else if (term) status = exitReason(term, "");
      else if (c.ready && c.state?.running) {
        running = true;
        ready++;
      }
    }
    if (status === "Completed" && running) status = "Running";
  }

  if (raw.metadata?.deletionTimestamp) status = raw.status?.reason === "NodeLost" ? "Unknown" : "Terminating";
  return { status, ready, restarts };
}

const PENDING = new Set(["Pending", "ContainerCreating", "PodInitializing", "Terminating"]);

function toneOf(status: string, ready: number, total: number): Pod["tone"] {
  if (status === "Completed" || status === "Succeeded") return "done";
  if (status === "Running") return ready === total ? "ok" : "pending";
  if (PENDING.has(status) || /^Init:\d+\/\d+$/.test(status)) return "pending";
  return "bad";
}

/** The pods in `kubectl get pods -o json` output, sorted by namespace and name. */
export function parsePods(json: string): Pod[] {
  const list = JSON.parse(json) as { items?: RawPod[] };
  const pods: Pod[] = [];
  for (const raw of list.items ?? []) {
    const podName = raw.metadata?.name;
    const namespace = raw.metadata?.namespace;
    if (!podName || !namespace) continue;
    const names = (list: { name?: string }[] | undefined) => (list ?? []).map((c) => c.name).filter((n): n is string => !!n);
    const containers = names(raw.spec?.containers);
    const initContainers = names(raw.spec?.initContainers);
    const total = containers.length || (raw.status?.containerStatuses ?? []).length;
    const { status, ready, restarts } = summarize(raw, initContainers.length || (raw.status?.initContainerStatuses ?? []).length);
    pods.push({
      namespace,
      name: podName,
      status,
      tone: toneOf(status, ready, total),
      ready,
      total,
      restarts,
      createdAt: raw.metadata?.creationTimestamp ?? null,
      node: raw.spec?.nodeName ?? null,
      containers,
      initContainers,
    });
  }
  return pods.sort((a, b) => a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
}

/** kubectl's AGE column (its HumanDuration): 45s, 5m30s, 12m, 5h3m, 20h, 3d4h, 12d, 2y. */
export function age(createdAt: string | null, now: number): string {
  if (!createdAt) return "";
  const total = Math.floor((now - Date.parse(createdAt)) / 1000);
  if (Number.isNaN(total)) return "";
  const s = Math.max(0, total);
  const m = Math.floor(s / 60);
  const h = Math.floor(s / 3600);
  const d = Math.floor(h / 24);
  if (s < 120) return `${s}s`;
  if (m < 10) return s % 60 === 0 ? `${m}m` : `${m}m${s % 60}s`;
  if (m < 180) return `${m}m`;
  if (h < 8) return m % 60 === 0 ? `${h}h` : `${h}h${m % 60}m`;
  if (h < 48) return `${h}h`;
  if (h < 192) return h % 24 === 0 ? `${d}d` : `${d}d${h % 24}h`;
  if (h < 24 * 365 * 2) return `${d}d`;
  return `${Math.floor(d / 365)}y`;
}

export type Failure = "noKubectl" | "noCluster" | "forbidden" | "other";

/** Why kubectl failed, in terms the panel can explain. */
export function failureOf(code: number | null, stderr: string): Failure {
  if (code === 127 || /kubectl'? is not recognized|kubectl: (command )?not found|command not found: kubectl|unknown command:? '?kubectl/i.test(stderr)) return "noKubectl";
  if (/\(Forbidden\)|is forbidden/i.test(stderr)) return "forbidden";
  if (/current-context is not set|no configuration has been provided|refused|Unable to connect to the server|couldn't get current server|deadline exceeded|i\/o timeout|no such host/i.test(stderr)) return "noCluster";
  return "other";
}
