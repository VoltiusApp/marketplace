// src/i18n.ts
var messages = {
  en: {
    title: "Kubernetes",
    noSession: "Open an SSH or local terminal to see the cluster its kubectl reaches.",
    unsupported: "This session cannot run commands.",
    notConnected: "Waiting for the session to connect.",
    context: "Context: {{name}}",
    noContext: "No current kubectl context",
    refresh: "Refresh",
    namespace: "Namespace",
    allNamespaces: "All namespaces",
    loading: "Loading pods\u2026",
    noPods: "No pods.",
    noKubectl: "kubectl is not installed on this host, or not on its PATH.",
    noCluster: "kubectl can't reach a cluster: {{error}}",
    failed: "kubectl failed: {{error}}",
    ready: "Ready containers",
    restarts_one: "{{count}} restart",
    restarts_other: "{{count}} restarts",
    node: "Node: {{name}}",
    logs: "Logs",
    shell: "Shell",
    shellFailed: "Could not open a shell: {{error}}",
    back: "Back",
    logsFor: "{{pod}} \xB7 {{container}}",
    logsEnded: "The log stream ended.",
    delete: "Delete pod",
    deleteTitle: "Delete pod {{name}}?",
    deleteMessage: "Kubernetes removes {{namespace}}/{{name}}. A Deployment or another controller starts a replacement; a pod without one is gone for good.",
    deleted: "Deleting {{name}}\u2026",
    deleteFailed: "Could not delete the pod: {{error}}",
    init: "init",
    previousLogs: "Previous",
    previousLogsHint: "Logs of the container before its last restart",
    previousLogsFor: "{{pod}} \xB7 {{container}} (before the last restart)",
    forbidden: "Your account may not list pods: {{error}}",
    contextNamespaceOnly: "Your account may not list pods in every namespace, so this shows the context's namespace.",
    timedOut: "kubectl did not answer within 20 seconds.",
    tooLarge: "The pod list is larger than 32 MB, too large to show here.",
    noOutput: "no output",
    typeShellTitle: "Type the shell command into this terminal?",
    typeShellMessage: "The panel can't open a new tab here, so it types this into the current terminal, into whatever runs there now: {{command}}"
  },
  fr: {
    title: "Kubernetes",
    noSession: "Ouvrez un terminal SSH ou local pour voir le cluster que son kubectl atteint.",
    unsupported: "Cette session ne peut pas ex\xE9cuter de commandes.",
    notConnected: "En attente de la connexion de la session.",
    context: "Contexte : {{name}}",
    noContext: "Aucun contexte kubectl actif",
    refresh: "Actualiser",
    namespace: "Espace de noms",
    allNamespaces: "Tous les espaces de noms",
    loading: "Chargement des pods\u2026",
    noPods: "Aucun pod.",
    noKubectl: "kubectl n'est pas install\xE9 sur cet h\xF4te, ou n'est pas dans son PATH.",
    noCluster: "kubectl n'atteint aucun cluster : {{error}}",
    failed: "\xC9chec de kubectl : {{error}}",
    ready: "Conteneurs pr\xEAts",
    restarts_one: "{{count}} red\xE9marrage",
    restarts_other: "{{count}} red\xE9marrages",
    node: "N\u0153ud : {{name}}",
    logs: "Journaux",
    shell: "Shell",
    shellFailed: "Impossible d'ouvrir un shell : {{error}}",
    back: "Retour",
    logsFor: "{{pod}} \xB7 {{container}}",
    logsEnded: "Le flux de journaux s'est arr\xEAt\xE9.",
    delete: "Supprimer le pod",
    deleteTitle: "Supprimer le pod {{name}} ?",
    deleteMessage: "Kubernetes supprime {{namespace}}/{{name}}. Un Deployment ou un autre contr\xF4leur en d\xE9marre un nouveau ; un pod sans contr\xF4leur dispara\xEEt d\xE9finitivement.",
    deleted: "Suppression de {{name}}\u2026",
    deleteFailed: "Impossible de supprimer le pod : {{error}}",
    init: "init",
    previousLogs: "Pr\xE9c\xE9dents",
    previousLogsHint: "Journaux du conteneur avant son dernier red\xE9marrage",
    previousLogsFor: "{{pod}} \xB7 {{container}} (avant le dernier red\xE9marrage)",
    forbidden: "Votre compte ne peut pas lister les pods : {{error}}",
    contextNamespaceOnly: "Votre compte ne peut pas lister les pods de tous les espaces de noms ; seul celui du contexte est affich\xE9.",
    timedOut: "kubectl n'a pas r\xE9pondu en 20 secondes.",
    tooLarge: "La liste des pods d\xE9passe 32 Mo, trop pour l'afficher ici.",
    noOutput: "aucune sortie",
    typeShellTitle: "Taper la commande shell dans ce terminal ?",
    typeShellMessage: "Le panneau ne peut pas ouvrir de nouvel onglet ici ; il tape donc ceci dans le terminal actuel, dans ce qui y tourne en ce moment : {{command}}"
  }
};

// src/KubePanel.tsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ConfirmModal, FormSelect, Icon, MobileScreenHeader, StatusDot, useActiveSession, useSessionById, useT } from "@voltius/ui";

// src/kubectl.ts
var LABEL = /^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/;
var SUBDOMAIN = /^[a-z0-9]([-a-z0-9.]{0,251}[a-z0-9])?$/;
function isLabel(value) {
  return LABEL.test(value);
}
function isPodName(value) {
  return SUBDOMAIN.test(value);
}
function checked(value, valid) {
  if (!valid(value)) throw new Error(`Not a Kubernetes name: ${JSON.stringify(value)}`);
  return value;
}
var ns = (v) => checked(v, isLabel);
var pod = (v) => checked(v, isPodName);
var container = (v) => checked(v, isLabel);
var CONTEXT_COMMAND = "kubectl config current-context";
function podsCommand(scope) {
  const where = scope === "cluster" ? " --all-namespaces" : "";
  return `kubectl get pods${where} --output=json --request-timeout=15s`;
}
function logsCommand(namespace, podName, name, tail, previous = false) {
  const lines = Math.max(0, Math.min(1e4, Math.floor(tail)));
  const follow = previous ? "--previous" : "--follow";
  return `kubectl logs ${follow} --tail=${lines} --namespace=${ns(namespace)} ${pod(podName)} --container=${container(name)}`;
}
function shellCommand(namespace, podName, name) {
  return `kubectl exec -it --namespace=${ns(namespace)} ${pod(podName)} --container=${container(name)} -- sh -c "command -v bash >/dev/null && exec bash || exec sh"`;
}
function deleteCommand(namespace, podName) {
  return `kubectl delete pod --namespace=${ns(namespace)} ${pod(podName)} --wait=false`;
}
function exitReason(t, prefix) {
  return t.signal ? `${prefix}Signal:${t.signal}` : `${prefix}ExitCode:${t.exitCode ?? 0}`;
}
function summarize(raw, initTotal) {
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
var PENDING = /* @__PURE__ */ new Set(["Pending", "ContainerCreating", "PodInitializing", "Terminating"]);
function toneOf(status, ready, total) {
  if (status === "Completed" || status === "Succeeded") return "done";
  if (status === "Running") return ready === total ? "ok" : "pending";
  if (PENDING.has(status) || /^Init:\d+\/\d+$/.test(status)) return "pending";
  return "bad";
}
function parsePods(json) {
  const list = JSON.parse(json);
  const pods = [];
  for (const raw of list.items ?? []) {
    const podName = raw.metadata?.name;
    const namespace = raw.metadata?.namespace;
    if (!podName || !namespace) continue;
    const names = (list2) => (list2 ?? []).map((c) => c.name).filter((n) => !!n);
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
      initContainers
    });
  }
  return pods.sort((a, b) => a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
}
function age(createdAt, now) {
  if (!createdAt) return "";
  const total = Math.floor((now - Date.parse(createdAt)) / 1e3);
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
function failureOf(code, stderr) {
  if (code === 127 || /kubectl'? is not recognized|kubectl: (command )?not found|command not found: kubectl|unknown command:? '?kubectl/i.test(stderr)) return "noKubectl";
  if (/\(Forbidden\)|is forbidden/i.test(stderr)) return "forbidden";
  if (/current-context is not set|no configuration has been provided|refused|Unable to connect to the server|couldn't get current server|deadline exceeded|i\/o timeout|no such host/i.test(stderr)) return "noCluster";
  return "other";
}

// src/KubePanel.tsx
import { jsx, jsxs } from "react/jsx-runtime";
var POLL_MS = 5e3;
var LOG_TAIL = 200;
var MAX_LOG_LINES = 2e3;
var NOTICE_MS = 6e3;
var MAX_POD_JSON = 32 * 1024 * 1024;
var DESKTOP = { touch: false, row: 26, text: 12, small: 11, icon: 13 };
var TOUCH = { touch: true, row: 48, text: 15, small: 13, icon: 18 };
var muted = { color: "var(--t-text-muted)" };
var TONE = { ok: "connected", pending: "connecting", bad: "error", done: "idle" };
function Hint({ d, warn, children }) {
  return /* @__PURE__ */ jsx("p", { style: { margin: 0, padding: d.touch ? "16px" : "8px 10px", fontSize: d.small, lineHeight: 1.5, color: warn ? "var(--t-status-error)" : "var(--t-text-muted)" }, children });
}
function actionButton(d) {
  return { ...muted, display: "inline-flex", alignItems: "center", gap: 4, padding: d.touch ? "0 12px" : "2px 6px", minHeight: d.touch ? 44 : void 0, borderRadius: 4, fontSize: d.small };
}
function connected(api, id, timeoutMs) {
  if (api.sessions.list().find((s) => s.id === id)?.status === "connected") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(done, timeoutMs);
    const off = api.sessions.onConnected((s) => s.id === id && done());
    function done() {
      clearTimeout(timer);
      off();
      resolve();
    }
  });
}
function opensNewTab(session) {
  return session.type === "ssh" && !!session.connectionId;
}
async function openShell(api, session, command) {
  if (opensNewTab(session)) {
    const id = await api.sessions.open(session.connectionId);
    await connected(api, id, 3e4);
    await api.sessions.sendCommand(id, command);
    return;
  }
  await api.sessions.sendCommand(session.id, command);
}
function Logs({ api, session, target, onBack, d }) {
  const t = useT(api);
  const [lines, setLines] = useState([]);
  const [ended, setEnded] = useState(null);
  const box = useRef(null);
  const atEnd = useRef(true);
  const nextId = useRef(0);
  const { pod: pod2, container: container2, previous } = target;
  useEffect(() => {
    const push = (chunk, err) => {
      const parts = chunk.split("\n");
      if (parts[parts.length - 1] === "") parts.pop();
      setLines((prev) => {
        const next = prev.concat(parts.map((text) => ({ id: nextId.current++, text, err })));
        return next.length > MAX_LOG_LINES ? next.slice(next.length - MAX_LOG_LINES) : next;
      });
    };
    let command;
    try {
      command = logsCommand(pod2.namespace, pod2.name, container2, LOG_TAIL, previous);
    } catch (e) {
      setEnded(t("failed", { error: String(e) }));
      return;
    }
    const handle = api.host.stream(session.id, command, {
      onStdout: (c) => push(c, false),
      onStderr: (c) => push(c, true)
    });
    handle.done.then(
      (r) => !r.cancelled && setEnded(t("logsEnded")),
      (e) => setEnded(t("failed", { error: String(e) }))
    );
    return () => handle.cancel();
  }, [api, session.id, pod2.namespace, pod2.name, container2, previous, t]);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [lines]);
  return /* @__PURE__ */ jsxs("div", { style: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }, children: [
    /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: d.touch ? "4px 12px" : "4px 8px", borderBottom: "1px solid var(--t-border)", fontSize: d.small }, children: [
      /* @__PURE__ */ jsx("button", { type: "button", onClick: onBack, title: t("back"), "aria-label": t("back"), style: actionButton(d), children: /* @__PURE__ */ jsx(Icon, { icon: "lucide:arrow-left", width: d.icon }) }),
      /* @__PURE__ */ jsx("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600 }, children: t(previous ? "previousLogsFor" : "logsFor", { pod: pod2.name, container: container2 }) })
    ] }),
    /* @__PURE__ */ jsxs(
      "div",
      {
        ref: box,
        onScroll: (e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 20;
        },
        style: { flex: 1, minHeight: 0, overflow: "auto", padding: "6px 8px", fontFamily: "var(--font-mono, monospace)", fontSize: d.small, lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-all" },
        children: [
          lines.map((l) => /* @__PURE__ */ jsx("div", { style: { minHeight: "1.45em", color: l.err ? "var(--t-status-warning)" : "var(--t-text-primary)" }, children: l.text }, l.id)),
          ended && /* @__PURE__ */ jsx("div", { style: { ...muted, marginTop: 6 }, children: ended })
        ]
      }
    )
  ] });
}
function ContainerLine({ name, init, onLogs, onPrevious, onShell, t, d }) {
  return /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, fontSize: d.small }, children: [
    /* @__PURE__ */ jsx("span", { style: { ...muted, display: "inline-flex" }, children: /* @__PURE__ */ jsx(Icon, { icon: init ? "lucide:hourglass" : "lucide:box", width: d.icon - 2 }) }),
    /* @__PURE__ */ jsxs("span", { style: { flex: 1, minWidth: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: [
      name,
      init && /* @__PURE__ */ jsx("span", { style: muted, children: ` \xB7 ${t("init")}` })
    ] }),
    /* @__PURE__ */ jsxs("button", { type: "button", onClick: onLogs, style: actionButton(d), children: [
      /* @__PURE__ */ jsx(Icon, { icon: "lucide:scroll-text", width: d.icon - 2 }),
      t("logs")
    ] }),
    onPrevious && /* @__PURE__ */ jsxs("button", { type: "button", onClick: onPrevious, title: t("previousLogsHint"), style: actionButton(d), children: [
      /* @__PURE__ */ jsx(Icon, { icon: "lucide:history", width: d.icon - 2 }),
      t("previousLogs")
    ] }),
    onShell && /* @__PURE__ */ jsxs("button", { type: "button", onClick: onShell, style: actionButton(d), children: [
      /* @__PURE__ */ jsx(Icon, { icon: "lucide:square-terminal", width: d.icon - 2 }),
      t("shell")
    ] })
  ] });
}
function PodRow({ pod: pod2, now, open, onToggle, onLogs, onShell, onDelete, t, d }) {
  return /* @__PURE__ */ jsxs("div", { style: { borderRadius: 4, background: open ? "var(--t-bg-elevated)" : void 0 }, children: [
    /* @__PURE__ */ jsxs(
      "button",
      {
        type: "button",
        className: "k8s-row",
        onClick: onToggle,
        title: pod2.node ? t("node", { name: pod2.node }) : void 0,
        style: { display: "flex", alignItems: "center", gap: d.touch ? 10 : 6, width: "100%", height: d.row, padding: "0 4px", borderRadius: 4, textAlign: "left", fontSize: d.text, color: "var(--t-text-primary)" },
        children: [
          /* @__PURE__ */ jsx(StatusDot, { tone: TONE[pod2.tone], label: pod2.status }),
          /* @__PURE__ */ jsx("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: pod2.name }),
          pod2.tone !== "ok" && /* @__PURE__ */ jsx("span", { style: { fontSize: d.small, color: pod2.tone === "bad" ? "var(--t-status-error)" : "var(--t-text-muted)", flexShrink: 0 }, children: pod2.status }),
          /* @__PURE__ */ jsxs("span", { title: t("ready"), style: { ...muted, fontSize: d.small, fontVariantNumeric: "tabular-nums", flexShrink: 0 }, children: [
            pod2.ready,
            "/",
            pod2.total
          ] }),
          pod2.restarts > 0 && /* @__PURE__ */ jsxs("span", { title: t("restarts", { count: pod2.restarts }), style: { fontSize: d.small, color: "var(--t-status-warning)", fontVariantNumeric: "tabular-nums", flexShrink: 0 }, children: [
            "\u21BB",
            pod2.restarts
          ] }),
          /* @__PURE__ */ jsx("span", { style: { ...muted, width: d.touch ? 48 : 38, textAlign: "right", fontSize: d.small, fontVariantNumeric: "tabular-nums", flexShrink: 0 }, children: age(pod2.createdAt, now) })
        ]
      }
    ),
    open && /* @__PURE__ */ jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 2, padding: d.touch ? "4px 12px 10px" : "2px 6px 6px 22px" }, children: [
      pod2.initContainers.map((c) => /* @__PURE__ */ jsx(ContainerLine, { name: c, init: true, onLogs: () => onLogs(c, false), t, d }, `init-${c}`)),
      pod2.containers.map((c) => /* @__PURE__ */ jsx(
        ContainerLine,
        {
          name: c,
          init: false,
          onLogs: () => onLogs(c, false),
          onPrevious: pod2.restarts > 0 ? () => onLogs(c, true) : void 0,
          onShell: () => onShell(c),
          t,
          d
        },
        c
      )),
      /* @__PURE__ */ jsx("div", { style: { display: "flex", justifyContent: "flex-end" }, children: /* @__PURE__ */ jsxs("button", { type: "button", onClick: onDelete, style: { ...actionButton(d), color: "var(--t-status-error)" }, children: [
        /* @__PURE__ */ jsx(Icon, { icon: "lucide:trash-2", width: d.icon - 2 }),
        t("delete")
      ] }) })
    ] })
  ] });
}
function errorText(t, load) {
  switch (load.reason) {
    case "noKubectl":
      return t("noKubectl");
    case "noCluster":
      return t("noCluster", { error: load.message });
    case "forbidden":
      return t("forbidden", { error: load.message });
    case "timedOut":
      return t("timedOut");
    case "tooLarge":
      return t("tooLarge");
    default:
      return t("failed", { error: load.message || t("noOutput") });
  }
}
function lastLine(text) {
  const lines = text.trim().split("\n");
  return (lines[lines.length - 1] ?? "").slice(0, 500);
}
function Cluster({ api, session, d, onShellOpened }) {
  const t = useT(api);
  const [load, setLoad] = useState({ kind: "loading" });
  const [scope, setScope] = useState("cluster");
  const [context, setContext] = useState(null);
  const [namespace, setNamespace] = useState("");
  const [openPod, setOpenPod] = useState(null);
  const [logs, setLogs] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [typedShell, setTypedShell] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const seq = useRef(0);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const readContext = useCallback(() => {
    api.host.exec(session.id, CONTEXT_COMMAND, { timeoutMs: 1e4 }).then(
      (r) => setContext(r.code === 0 ? r.stdout.trim() || null : null),
      () => setContext(null)
    );
  }, [api, session.id]);
  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    setBusy(true);
    let next;
    try {
      const r = await api.host.exec(session.id, podsCommand(scopeRef.current), { timeoutMs: 2e4, maxBytes: MAX_POD_JSON });
      if (r.timedOut) next = { kind: "error", reason: "timedOut", message: "" };
      else if (r.truncated) next = { kind: "error", reason: "tooLarge", message: "" };
      else if (r.code !== 0) {
        const message = lastLine(r.stderr || r.stdout);
        const reason = failureOf(r.code, r.stderr);
        if (reason === "forbidden" && scopeRef.current === "cluster") {
          scopeRef.current = "context";
          if (mine === seq.current) setScope("context");
          return;
        }
        next = { kind: "error", reason, message };
      } else next = { kind: "ready", pods: parsePods(r.stdout) };
    } catch (e) {
      next = { kind: "error", reason: "other", message: String(e) };
    }
    if (mine !== seq.current) return;
    setLoad(next);
    setNow(Date.now());
    setBusy(false);
  }, [api, session.id]);
  useEffect(readContext, [readContext]);
  useEffect(() => {
    if (logs) return;
    let alive = true;
    let timer;
    const loop = async () => {
      if (typeof document === "undefined" || document.visibilityState !== "hidden") await refresh();
      if (alive) timer = setTimeout(loop, POLL_MS);
    };
    void loop();
    return () => {
      alive = false;
      seq.current++;
      if (timer) clearTimeout(timer);
    };
  }, [refresh, logs, scope]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(id);
  }, [notice]);
  const pods = load.kind === "ready" ? load.pods : [];
  const namespaces = [...new Set(pods.map((p) => p.namespace))];
  useEffect(() => {
    if (namespace && load.kind === "ready" && !namespaces.includes(namespace)) setNamespace("");
  }, [namespace, load, namespaces]);
  if (logs) {
    return /* @__PURE__ */ jsx(Logs, { api, session, target: logs, onBack: () => setLogs(null), d });
  }
  const shown = namespace ? pods.filter((p) => p.namespace === namespace) : pods;
  const groups = namespaces.filter((n) => !namespace || n === namespace);
  const runShell = (command) => {
    setNotice(null);
    openShell(api, session, command).then(
      () => opensNewTab(session) && onShellOpened?.(),
      (e) => setNotice(t("shellFailed", { error: String(e) }))
    );
  };
  const shell = (pod2, container2) => {
    let command;
    try {
      command = shellCommand(pod2.namespace, pod2.name, container2);
    } catch (e) {
      setNotice(t("shellFailed", { error: String(e) }));
      return;
    }
    if (opensNewTab(session)) runShell(command);
    else setTypedShell(command);
  };
  const remove = async (pod2) => {
    setConfirm(null);
    try {
      const r = await api.host.exec(session.id, deleteCommand(pod2.namespace, pod2.name), { timeoutMs: 3e4 });
      setNotice(r.code === 0 ? t("deleted", { name: pod2.name }) : t("deleteFailed", { error: lastLine(r.stderr || r.stdout) || t("noOutput") }));
    } catch (e) {
      setNotice(t("deleteFailed", { error: String(e) }));
    }
    void refresh();
  };
  return /* @__PURE__ */ jsxs(
    "div",
    {
      style: {
        display: "flex",
        flexDirection: "column",
        gap: d.touch ? 10 : 6,
        padding: d.touch ? "12px 16px" : "8px 10px",
        fontSize: d.text,
        color: "var(--t-text-primary)",
        ...d.touch ? {} : { height: "100%", overflowY: "auto", boxSizing: "border-box" }
      },
      children: [
        !d.touch && /* @__PURE__ */ jsx("style", { children: `.k8s-row:hover{background:var(--t-bg-elevated)}` }),
        /* @__PURE__ */ jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
          /* @__PURE__ */ jsx("span", { style: { ...muted, display: "inline-flex" }, children: /* @__PURE__ */ jsx(Icon, { icon: "lucide:ship-wheel", width: d.icon }) }),
          /* @__PURE__ */ jsx("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: d.small }, title: context ?? void 0, children: context ? t("context", { name: context }) : t("noContext") }),
          /* @__PURE__ */ jsx(
            "button",
            {
              type: "button",
              onClick: () => {
                readContext();
                void refresh();
              },
              disabled: busy,
              title: t("refresh"),
              "aria-label": t("refresh"),
              style: { ...actionButton(d), opacity: busy ? 0.5 : 1 },
              children: /* @__PURE__ */ jsx(Icon, { icon: "lucide:refresh-cw", width: d.icon })
            }
          )
        ] }),
        scope === "context" && /* @__PURE__ */ jsx("div", { style: { ...muted, fontSize: d.small }, children: t("contextNamespaceOnly") }),
        namespaces.length > 1 && /* @__PURE__ */ jsx(
          FormSelect,
          {
            value: namespace,
            ariaLabel: t("namespace"),
            options: [{ value: "", label: t("allNamespaces") }, ...namespaces.map((n) => ({ value: n, label: n }))],
            onChange: setNamespace
          }
        ),
        notice && /* @__PURE__ */ jsx("div", { style: { ...muted, fontSize: d.small }, role: "status", children: notice }),
        load.kind === "loading" && /* @__PURE__ */ jsx(Hint, { d, children: t("loading") }),
        load.kind === "error" && /* @__PURE__ */ jsx(Hint, { d, warn: load.reason !== "noKubectl", children: errorText(t, load) }),
        load.kind === "ready" && shown.length === 0 && /* @__PURE__ */ jsx(Hint, { d, children: t("noPods") }),
        groups.map((n) => /* @__PURE__ */ jsxs("div", { style: { display: "flex", flexDirection: "column" }, children: [
          /* @__PURE__ */ jsx("div", { style: { ...muted, fontSize: d.small, fontWeight: 600, padding: "4px 4px 2px" }, children: n }),
          shown.filter((p) => p.namespace === n).map((pod2) => {
            const key = `${pod2.namespace}/${pod2.name}`;
            return /* @__PURE__ */ jsx(
              PodRow,
              {
                pod: pod2,
                now,
                open: openPod === key,
                onToggle: () => setOpenPod(openPod === key ? null : key),
                onLogs: (container2, previous) => setLogs({ pod: pod2, container: container2, previous }),
                onShell: (container2) => shell(pod2, container2),
                onDelete: () => setConfirm(pod2),
                t,
                d
              },
              key
            );
          })
        ] }, n)),
        confirm && /* @__PURE__ */ jsx(
          ConfirmModal,
          {
            title: t("deleteTitle", { name: confirm.name }),
            message: t("deleteMessage", { namespace: confirm.namespace, name: confirm.name }),
            confirmLabel: t("delete"),
            onConfirm: () => void remove(confirm),
            onCancel: () => setConfirm(null)
          }
        ),
        typedShell && /* @__PURE__ */ jsx(
          ConfirmModal,
          {
            title: t("typeShellTitle"),
            message: t("typeShellMessage", { command: typedShell }),
            confirmLabel: t("shell"),
            onConfirm: () => {
              const command = typedShell;
              setTypedShell(null);
              runShell(command);
            },
            onCancel: () => setTypedShell(null)
          }
        )
      ]
    }
  );
}
function unavailable(t, session) {
  if (!session) return t("noSession");
  if (session.type !== "ssh" && session.type !== "local") return t("unsupported");
  if (session.status !== "connected") return t("notConnected");
  return null;
}
function Kube({ api, session, d, onShellOpened }) {
  const message = unavailable(useT(api), session);
  if (message || !session) return /* @__PURE__ */ jsx(Hint, { d, children: message });
  return /* @__PURE__ */ jsx(Cluster, { api, session, d, onShellOpened }, session.id);
}
function createKubePanel(api) {
  return function KubePanel() {
    return /* @__PURE__ */ jsx(Kube, { api, session: useActiveSession(api), d: DESKTOP });
  };
}
function createMobileKubeScreen(api) {
  return function MobileKubeScreen({ sessionId, onBack }) {
    const t = useT(api);
    const session = useSessionById(api, sessionId);
    return /* @__PURE__ */ jsxs("div", { style: { position: "absolute", inset: 0, zIndex: 30, display: "flex", flexDirection: "column", background: "var(--t-bg-base)" }, children: [
      /* @__PURE__ */ jsx(MobileScreenHeader, { title: t("title"), subtitle: session?.connectionName, onBack }),
      /* @__PURE__ */ jsx("div", { style: { flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: "env(safe-area-inset-bottom, 0px)" }, children: /* @__PURE__ */ jsx(Kube, { api, session, d: TOUCH, onShellOpened: onBack }) })
    ] });
  };
}

// src/index.tsx
function register(api) {
  api.i18n.register(messages);
  const off = api.ui.registerRightPanelSection({
    id: "kubernetes",
    label: () => api.i18n.t("title"),
    icon: "lucide:ship-wheel",
    component: createKubePanel(api),
    order: 46
  });
  const offMobile = api.ui.registerMobileScreen({
    id: "kubernetes",
    kind: "kubernetes",
    render: createMobileKubeScreen(api)
  });
  return () => {
    off();
    offMobile();
  };
}
export {
  register as default
};
