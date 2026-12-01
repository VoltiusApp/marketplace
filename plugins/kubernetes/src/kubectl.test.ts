import { describe, expect, it } from "vitest";
import { age, deleteCommand, failureOf, isLabel, isPodName, logsCommand, parsePods, podsCommand, shellCommand } from "./kubectl";

const pod = (status: object, extra: object = {}) => ({
  metadata: { name: "p", namespace: "ns" },
  spec: { containers: [{ name: "app" }], ...extra },
  status,
});
const statusOf = (raw: object) => parsePods(JSON.stringify({ items: [raw] }))[0];
const running = { running: {} };

describe("names", () => {
  it("accepts Kubernetes names and refuses anything a shell could read as syntax", () => {
    for (const ok of ["web", "web-7d9f", "0"]) expect(isLabel(ok), ok).toBe(true);
    expect(isPodName("a.b-c")).toBe(true);
    expect(isLabel("a.b")).toBe(false);
    expect(isLabel("x".repeat(64))).toBe(false);
    for (const bad of ["", "Web", "-web", "web-", "a b", "a;rm", "$(id)", "a'b", 'a"b', "a%b", "a`b", "a\nb", "x".repeat(254)]) {
      expect(isPodName(bad), bad).toBe(false);
      expect(isLabel(bad), bad).toBe(false);
    }
  });

  it("refuses to build a command around an invalid name", () => {
    expect(() => logsCommand("shop", "web;reboot", "app", 100)).toThrow();
    expect(() => shellCommand("shop", "web", "$(id)")).toThrow();
    expect(() => deleteCommand("Shop", "web")).toThrow();
    expect(() => shellCommand("a.b", "web", "app")).toThrow();
  });
});

describe("commands", () => {
  it("builds the kubectl lines", () => {
    expect(podsCommand("cluster")).toBe("kubectl get pods --all-namespaces --output=json --request-timeout=15s");
    expect(podsCommand("context")).toBe("kubectl get pods --output=json --request-timeout=15s");
    expect(logsCommand("shop", "web-7d9f", "app", 200)).toBe("kubectl logs --follow --tail=200 --namespace=shop web-7d9f --container=app");
    expect(logsCommand("shop", "web", "app", 50, true)).toBe("kubectl logs --previous --tail=50 --namespace=shop web --container=app");
    expect(logsCommand("shop", "web", "app", 1e9)).toContain("--tail=10000");
    expect(shellCommand("shop", "web", "app")).toBe(
      'kubectl exec -it --namespace=shop web --container=app -- sh -c "command -v bash >/dev/null && exec bash || exec sh"',
    );
    expect(deleteCommand("shop", "web")).toBe("kubectl delete pod --namespace=shop web --wait=false");
  });
});

describe("parsePods", () => {
  it("derives STATUS, READY and RESTARTS like kubectl's pod printer", () => {
    expect(statusOf(pod({ phase: "Running", containerStatuses: [{ ready: true, restartCount: 2, state: running }] }))).toMatchObject({
      status: "Running",
      tone: "ok",
      ready: 1,
      total: 1,
      restarts: 2,
    });
    expect(
      statusOf(pod({ phase: "Running", containerStatuses: [{ ready: false, restartCount: 5, state: { waiting: { reason: "CrashLoopBackOff" } } }] })),
    ).toMatchObject({ status: "CrashLoopBackOff", tone: "bad", ready: 0, restarts: 5 });
    expect(statusOf(pod({ phase: "Succeeded", containerStatuses: [{ state: { terminated: { reason: "Completed", exitCode: 0 } } }] }))).toMatchObject({
      status: "Completed",
      tone: "done",
    });
    expect(statusOf(pod({ phase: "Failed", containerStatuses: [{ state: { terminated: { exitCode: 137 } } }] })).status).toBe("ExitCode:137");
    expect(statusOf(pod({ phase: "Failed", reason: "Evicted" })).status).toBe("Evicted");
    const deleting = { ...pod({ phase: "Running", containerStatuses: [{ ready: true, state: running }] }), metadata: { name: "p", namespace: "ns", deletionTimestamp: "x" } };
    expect(statusOf(deleting).status).toBe("Terminating");
  });

  it("shows init containers the way kubectl does", () => {
    const init = { initContainers: [{ name: "migrate" }, { name: "seed" }] };
    const waiting = statusOf(
      pod({ phase: "Pending", initContainerStatuses: [{ state: { terminated: { exitCode: 0 } } }, { state: { waiting: { reason: "PodInitializing" } } }] }, init),
    );
    expect(waiting).toMatchObject({ status: "Init:1/2", tone: "pending", initContainers: ["migrate", "seed"] });
    const crashing = statusOf(pod({ phase: "Pending", initContainerStatuses: [{ restartCount: 3, state: { waiting: { reason: "CrashLoopBackOff" } } }] }, init));
    expect(crashing).toMatchObject({ status: "Init:CrashLoopBackOff", tone: "bad", restarts: 3 });
    expect(statusOf(pod({ phase: "Pending", initContainerStatuses: [{ state: { terminated: { exitCode: 2 } } }] }, init)).status).toBe("Init:ExitCode:2");
  });

  it("sorts by namespace and name and skips nameless items", () => {
    const items = [
      { metadata: { name: "b", namespace: "z" }, spec: {}, status: {} },
      { metadata: { name: "a", namespace: "z" }, spec: {}, status: {} },
      { metadata: { name: "c", namespace: "a" }, spec: {}, status: {} },
      { metadata: { namespace: "broken" } },
    ];
    expect(parsePods(JSON.stringify({ items })).map((p) => `${p.namespace}/${p.name}`)).toEqual(["a/c", "z/a", "z/b"]);
    expect(parsePods('{"items":[]}')).toEqual([]);
  });
});

describe("age and failures", () => {
  it("formats ages like kubectl's AGE column", () => {
    const now = Date.parse("2026-12-01T10:00:00Z");
    const ago = (s: number) => age(new Date(now - s * 1000).toISOString(), now);
    expect(ago(45)).toBe("45s");
    expect(ago(330)).toBe("5m30s");
    expect(ago(30 * 60)).toBe("30m");
    expect(ago(5 * 3600 + 180)).toBe("5h3m");
    expect(ago(20 * 3600)).toBe("20h");
    expect(ago(3 * 86400 + 4 * 3600)).toBe("3d4h");
    expect(ago(12 * 86400)).toBe("12d");
    expect(age(null, now)).toBe("");
  });

  it("tells a missing kubectl, a missing cluster and missing rights apart", () => {
    expect(failureOf(127, "")).toBe("noKubectl");
    expect(failureOf(1, "bash: kubectl: command not found")).toBe("noKubectl");
    expect(failureOf(1, "'kubectl' is not recognized as an internal or external command")).toBe("noKubectl");
    expect(failureOf(1, "fish: Unknown command: kubectl")).toBe("noKubectl");
    expect(failureOf(1, "error: current-context is not set")).toBe("noCluster");
    expect(failureOf(1, "The connection to the server localhost:8080 was refused - did you specify the right host or port?")).toBe("noCluster");
    expect(failureOf(1, 'Error from server (Forbidden): pods is forbidden: User "dev" cannot list resource "pods" at the cluster scope')).toBe("forbidden");
    expect(failureOf(1, 'Error from server (NotFound): pods "x" not found')).toBe("other");
  });
});
