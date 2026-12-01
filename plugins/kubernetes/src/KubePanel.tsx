import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FC, type ReactNode } from "react";
import { ConfirmModal, FormSelect, Icon, MobileScreenHeader, StatusDot, useActiveSession, useSessionById, useT, type StatusTone } from "@voltius/ui";
import type { MobileScreenProps, PluginAPI, PluginSession } from "@voltius/plugin-types";
import { age, CONTEXT_COMMAND, deleteCommand, failureOf, logsCommand, parsePods, podsCommand, shellCommand, type Failure, type Pod } from "./kubectl";

const POLL_MS = 5000;
const LOG_TAIL = 200;
const MAX_LOG_LINES = 2000;
const NOTICE_MS = 6000;
const MAX_POD_JSON = 32 * 1024 * 1024;

interface Density {
  touch: boolean;
  row: number;
  text: number;
  small: number;
  icon: number;
}

const DESKTOP: Density = { touch: false, row: 26, text: 12, small: 11, icon: 13 };
const TOUCH: Density = { touch: true, row: 48, text: 15, small: 13, icon: 18 };

const muted: CSSProperties = { color: "var(--t-text-muted)" };

const TONE: Record<Pod["tone"], StatusTone> = { ok: "connected", pending: "connecting", bad: "error", done: "idle" };

type T = PluginAPI["i18n"]["t"];

function Hint({ d, warn, children }: { d: Density; warn?: boolean; children: ReactNode }) {
  return <p style={{ margin: 0, padding: d.touch ? "16px" : "8px 10px", fontSize: d.small, lineHeight: 1.5, color: warn ? "var(--t-status-error)" : "var(--t-text-muted)" }}>{children}</p>;
}

function actionButton(d: Density): CSSProperties {
  return { ...muted, display: "inline-flex", alignItems: "center", gap: 4, padding: d.touch ? "0 12px" : "2px 6px", minHeight: d.touch ? 44 : undefined, borderRadius: 4, fontSize: d.small };
}

/** Resolves once `id` is connected, or after `timeoutMs` (the command then still queues in the tab). */
function connected(api: PluginAPI, id: string, timeoutMs: number): Promise<void> {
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

/** An SSH session with a saved connection gets a new tab to the same host. */
function opensNewTab(session: PluginSession): boolean {
  return session.type === "ssh" && !!session.connectionId;
}

async function openShell(api: PluginAPI, session: PluginSession, command: string): Promise<void> {
  if (opensNewTab(session)) {
    const id = await api.sessions.open(session.connectionId);
    await connected(api, id, 30_000);
    await api.sessions.sendCommand(id, command);
    return;
  }
  await api.sessions.sendCommand(session.id, command);
}

interface LogTarget {
  pod: Pod;
  container: string;
  previous: boolean;
}

function Logs({ api, session, target, onBack, d }: { api: PluginAPI; session: PluginSession; target: LogTarget; onBack: () => void; d: Density }) {
  const t = useT(api);
  const [lines, setLines] = useState<{ id: number; text: string; err: boolean }[]>([]);
  const [ended, setEnded] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const nextId = useRef(0);
  const { pod, container, previous } = target;

  useEffect(() => {
    const push = (chunk: string, err: boolean) => {
      const parts = chunk.split("\n");
      if (parts[parts.length - 1] === "") parts.pop();
      setLines((prev) => {
        const next = prev.concat(parts.map((text) => ({ id: nextId.current++, text, err })));
        return next.length > MAX_LOG_LINES ? next.slice(next.length - MAX_LOG_LINES) : next;
      });
    };
    let command: string;
    try {
      command = logsCommand(pod.namespace, pod.name, container, LOG_TAIL, previous);
    } catch (e) {
      setEnded(t("failed", { error: String(e) }));
      return;
    }
    const handle = api.host.stream(session.id, command, {
      onStdout: (c) => push(c, false),
      onStderr: (c) => push(c, true),
    });
    handle.done.then(
      (r) => !r.cancelled && setEnded(t("logsEnded")),
      (e) => setEnded(t("failed", { error: String(e) })),
    );
    return () => handle.cancel();
  }, [api, session.id, pod.namespace, pod.name, container, previous, t]);

  // Follows the end only while the reader is there; scrolling up to read stops it.
  useLayoutEffect(() => {
    const el = box.current;
    if (el && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: d.touch ? "4px 12px" : "4px 8px", borderBottom: "1px solid var(--t-border)", fontSize: d.small }}>
        <button type="button" onClick={onBack} title={t("back")} aria-label={t("back")} style={actionButton(d)}>
          <Icon icon="lucide:arrow-left" width={d.icon} />
        </button>
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600 }}>
          {t(previous ? "previousLogsFor" : "logsFor", { pod: pod.name, container })}
        </span>
      </div>
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 20;
        }}
        style={{ flex: 1, minHeight: 0, overflow: "auto", padding: "6px 8px", fontFamily: "var(--font-mono, monospace)", fontSize: d.small, lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-all" }}
      >
        {lines.map((l) => (
          <div key={l.id} style={{ minHeight: "1.45em", color: l.err ? "var(--t-status-warning)" : "var(--t-text-primary)" }}>{l.text}</div>
        ))}
        {ended && <div style={{ ...muted, marginTop: 6 }}>{ended}</div>}
      </div>
    </div>
  );
}

function ContainerLine({ name, init, onLogs, onPrevious, onShell, t, d }: {
  name: string;
  init: boolean;
  onLogs: () => void;
  onPrevious?: () => void;
  onShell?: () => void;
  t: T;
  d: Density;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4, fontSize: d.small }}>
      <span style={{ ...muted, display: "inline-flex" }}><Icon icon={init ? "lucide:hourglass" : "lucide:box"} width={d.icon - 2} /></span>
      <span style={{ flex: 1, minWidth: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {name}
        {init && <span style={muted}>{` · ${t("init")}`}</span>}
      </span>
      <button type="button" onClick={onLogs} style={actionButton(d)}>
        <Icon icon="lucide:scroll-text" width={d.icon - 2} />
        {t("logs")}
      </button>
      {onPrevious && (
        <button type="button" onClick={onPrevious} title={t("previousLogsHint")} style={actionButton(d)}>
          <Icon icon="lucide:history" width={d.icon - 2} />
          {t("previousLogs")}
        </button>
      )}
      {onShell && (
        <button type="button" onClick={onShell} style={actionButton(d)}>
          <Icon icon="lucide:square-terminal" width={d.icon - 2} />
          {t("shell")}
        </button>
      )}
    </div>
  );
}

function PodRow({ pod, now, open, onToggle, onLogs, onShell, onDelete, t, d }: {
  pod: Pod;
  now: number;
  open: boolean;
  onToggle: () => void;
  onLogs: (container: string, previous: boolean) => void;
  onShell: (container: string) => void;
  onDelete: () => void;
  t: T;
  d: Density;
}) {
  return (
    <div style={{ borderRadius: 4, background: open ? "var(--t-bg-elevated)" : undefined }}>
      <button
        type="button"
        className="k8s-row"
        onClick={onToggle}
        title={pod.node ? t("node", { name: pod.node }) : undefined}
        style={{ display: "flex", alignItems: "center", gap: d.touch ? 10 : 6, width: "100%", height: d.row, padding: "0 4px", borderRadius: 4, textAlign: "left", fontSize: d.text, color: "var(--t-text-primary)" }}
      >
        <StatusDot tone={TONE[pod.tone]} label={pod.status} />
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pod.name}</span>
        {pod.tone !== "ok" && <span style={{ fontSize: d.small, color: pod.tone === "bad" ? "var(--t-status-error)" : "var(--t-text-muted)", flexShrink: 0 }}>{pod.status}</span>}
        <span title={t("ready")} style={{ ...muted, fontSize: d.small, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{pod.ready}/{pod.total}</span>
        {pod.restarts > 0 && (
          <span title={t("restarts", { count: pod.restarts })} style={{ fontSize: d.small, color: "var(--t-status-warning)", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>↻{pod.restarts}</span>
        )}
        <span style={{ ...muted, width: d.touch ? 48 : 38, textAlign: "right", fontSize: d.small, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{age(pod.createdAt, now)}</span>
      </button>
      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: d.touch ? "4px 12px 10px" : "2px 6px 6px 22px" }}>
          {pod.initContainers.map((c) => (
            <ContainerLine key={`init-${c}`} name={c} init onLogs={() => onLogs(c, false)} t={t} d={d} />
          ))}
          {pod.containers.map((c) => (
            <ContainerLine
              key={c}
              name={c}
              init={false}
              onLogs={() => onLogs(c, false)}
              onPrevious={pod.restarts > 0 ? () => onLogs(c, true) : undefined}
              onShell={() => onShell(c)}
              t={t}
              d={d}
            />
          ))}
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" onClick={onDelete} style={{ ...actionButton(d), color: "var(--t-status-error)" }}>
              <Icon icon="lucide:trash-2" width={d.icon - 2} />
              {t("delete")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type Load =
  | { kind: "loading" }
  | { kind: "ready"; pods: Pod[] }
  | { kind: "error"; reason: Failure | "timedOut" | "tooLarge"; message: string };

function errorText(t: T, load: Extract<Load, { kind: "error" }>): string {
  switch (load.reason) {
    case "noKubectl": return t("noKubectl");
    case "noCluster": return t("noCluster", { error: load.message });
    case "forbidden": return t("forbidden", { error: load.message });
    case "timedOut": return t("timedOut");
    case "tooLarge": return t("tooLarge");
    default: return t("failed", { error: load.message || t("noOutput") });
  }
}

/** The last line of kubectl's error output: the reason, without pages of context. */
function lastLine(text: string): string {
  const lines = text.trim().split("\n");
  return (lines[lines.length - 1] ?? "").slice(0, 500);
}

function Cluster({ api, session, d, onShellOpened }: { api: PluginAPI; session: PluginSession; d: Density; onShellOpened?: () => void }) {
  const t = useT(api);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [scope, setScope] = useState<"cluster" | "context">("cluster");
  const [context, setContext] = useState<string | null>(null);
  const [namespace, setNamespace] = useState("");
  const [openPod, setOpenPod] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogTarget | null>(null);
  const [confirm, setConfirm] = useState<Pod | null>(null);
  const [typedShell, setTypedShell] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const seq = useRef(0);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  const readContext = useCallback(() => {
    api.host.exec(session.id, CONTEXT_COMMAND, { timeoutMs: 10_000 }).then(
      (r) => setContext(r.code === 0 ? r.stdout.trim() || null : null),
      () => setContext(null),
    );
  }, [api, session.id]);

  /** One request at a time; only the newest answer is shown. */
  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    setBusy(true);
    let next: Load;
    try {
      const r = await api.host.exec(session.id, podsCommand(scopeRef.current), { timeoutMs: 20_000, maxBytes: MAX_POD_JSON });
      if (r.timedOut) next = { kind: "error", reason: "timedOut", message: "" };
      else if (r.truncated) next = { kind: "error", reason: "tooLarge", message: "" };
      else if (r.code !== 0) {
        const message = lastLine(r.stderr || r.stdout);
        const reason = failureOf(r.code, r.stderr);
        if (reason === "forbidden" && scopeRef.current === "cluster") {
          // Rights in one namespace only: show the context's namespace instead.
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
    let timer: ReturnType<typeof setTimeout> | undefined;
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
    return <Logs api={api} session={session} target={logs} onBack={() => setLogs(null)} d={d} />;
  }

  const shown = namespace ? pods.filter((p) => p.namespace === namespace) : pods;
  const groups = namespaces.filter((n) => !namespace || n === namespace);

  const runShell = (command: string) => {
    setNotice(null);
    openShell(api, session, command).then(
      () => opensNewTab(session) && onShellOpened?.(),
      (e) => setNotice(t("shellFailed", { error: String(e) })),
    );
  };

  const shell = (pod: Pod, container: string) => {
    let command: string;
    try {
      command = shellCommand(pod.namespace, pod.name, container);
    } catch (e) {
      setNotice(t("shellFailed", { error: String(e) }));
      return;
    }
    // Typing into the user's own terminal lands in whatever runs there: ask first.
    if (opensNewTab(session)) runShell(command);
    else setTypedShell(command);
  };

  const remove = async (pod: Pod) => {
    setConfirm(null);
    try {
      const r = await api.host.exec(session.id, deleteCommand(pod.namespace, pod.name), { timeoutMs: 30_000 });
      setNotice(r.code === 0 ? t("deleted", { name: pod.name }) : t("deleteFailed", { error: lastLine(r.stderr || r.stdout) || t("noOutput") }));
    } catch (e) {
      setNotice(t("deleteFailed", { error: String(e) }));
    }
    void refresh();
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: d.touch ? 10 : 6,
        padding: d.touch ? "12px 16px" : "8px 10px",
        fontSize: d.text,
        color: "var(--t-text-primary)",
        ...(d.touch ? {} : { height: "100%", overflowY: "auto", boxSizing: "border-box" }),
      }}
    >
      {!d.touch && <style>{`.k8s-row:hover{background:var(--t-bg-elevated)}`}</style>}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ ...muted, display: "inline-flex" }}><Icon icon="lucide:ship-wheel" width={d.icon} /></span>
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: d.small }} title={context ?? undefined}>
          {context ? t("context", { name: context }) : t("noContext")}
        </span>
        <button
          type="button"
          onClick={() => {
            readContext();
            void refresh();
          }}
          disabled={busy}
          title={t("refresh")}
          aria-label={t("refresh")}
          style={{ ...actionButton(d), opacity: busy ? 0.5 : 1 }}
        >
          <Icon icon="lucide:refresh-cw" width={d.icon} />
        </button>
      </div>

      {scope === "context" && <div style={{ ...muted, fontSize: d.small }}>{t("contextNamespaceOnly")}</div>}

      {namespaces.length > 1 && (
        <FormSelect
          value={namespace}
          ariaLabel={t("namespace")}
          options={[{ value: "", label: t("allNamespaces") }, ...namespaces.map((n) => ({ value: n, label: n }))]}
          onChange={setNamespace}
        />
      )}

      {notice && <div style={{ ...muted, fontSize: d.small }} role="status">{notice}</div>}

      {load.kind === "loading" && <Hint d={d}>{t("loading")}</Hint>}
      {load.kind === "error" && <Hint d={d} warn={load.reason !== "noKubectl"}>{errorText(t, load)}</Hint>}
      {load.kind === "ready" && shown.length === 0 && <Hint d={d}>{t("noPods")}</Hint>}

      {groups.map((n) => (
        <div key={n} style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ ...muted, fontSize: d.small, fontWeight: 600, padding: "4px 4px 2px" }}>{n}</div>
          {shown
            .filter((p) => p.namespace === n)
            .map((pod) => {
              const key = `${pod.namespace}/${pod.name}`;
              return (
                <PodRow
                  key={key}
                  pod={pod}
                  now={now}
                  open={openPod === key}
                  onToggle={() => setOpenPod(openPod === key ? null : key)}
                  onLogs={(container, previous) => setLogs({ pod, container, previous })}
                  onShell={(container) => shell(pod, container)}
                  onDelete={() => setConfirm(pod)}
                  t={t}
                  d={d}
                />
              );
            })}
        </div>
      ))}

      {confirm && (
        <ConfirmModal
          title={t("deleteTitle", { name: confirm.name })}
          message={t("deleteMessage", { namespace: confirm.namespace, name: confirm.name })}
          confirmLabel={t("delete")}
          onConfirm={() => void remove(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}

      {typedShell && (
        <ConfirmModal
          title={t("typeShellTitle")}
          message={t("typeShellMessage", { command: typedShell })}
          confirmLabel={t("shell")}
          onConfirm={() => {
            const command = typedShell;
            setTypedShell(null);
            runShell(command);
          }}
          onCancel={() => setTypedShell(null)}
        />
      )}
    </div>
  );
}

function unavailable(t: T, session: PluginSession | null): string | null {
  if (!session) return t("noSession");
  if (session.type !== "ssh" && session.type !== "local") return t("unsupported");
  if (session.status !== "connected") return t("notConnected");
  return null;
}

function Kube({ api, session, d, onShellOpened }: { api: PluginAPI; session: PluginSession | null; d: Density; onShellOpened?: () => void }) {
  const message = unavailable(useT(api), session);
  if (message || !session) return <Hint d={d}>{message}</Hint>;
  return <Cluster key={session.id} api={api} session={session} d={d} onShellOpened={onShellOpened} />;
}

export function createKubePanel(api: PluginAPI): FC {
  return function KubePanel() {
    return <Kube api={api} session={useActiveSession(api)} d={DESKTOP} />;
  };
}

export function createMobileKubeScreen(api: PluginAPI): FC<MobileScreenProps> {
  return function MobileKubeScreen({ sessionId, onBack }) {
    const t = useT(api);
    const session = useSessionById(api, sessionId);
    return (
      <div style={{ position: "absolute", inset: 0, zIndex: 30, display: "flex", flexDirection: "column", background: "var(--t-bg-base)" }}>
        <MobileScreenHeader title={t("title")} subtitle={session?.connectionName} onBack={onBack} />
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          {/* A new shell tab opens under this screen: leave it so the tab shows. */}
          <Kube api={api} session={session} d={TOUCH} onShellOpened={onBack} />
        </div>
      </div>
    );
  };
}
