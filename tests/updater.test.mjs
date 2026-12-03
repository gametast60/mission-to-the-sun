import test from "node:test";
import assert from "node:assert/strict";
import { createUpdater } from "../src/platform/pwa/updater.js";
class Target extends EventTarget {
  emit(type, props = {}) {
    const e = new Event(type);
    Object.assign(e, props);
    this.dispatchEvent(e);
  }
}
function setup({
  waiting = false,
  installing = false,
  offline = false,
  clients = 1,
  timeout = 1000,
  failFlush = false,
} = {}) {
  const sw = new Target(),
    reg = new Target(),
    worker = new Target(),
    states = [],
    saved = new Map();
  let updates = 0,
    flushes = 0,
    reloads = 0;
  worker.state = installing ? "installing" : "installed";
  reg.installing = installing ? worker : null;
  reg.waiting = waiting ? worker : null;
  sw.getRegistration = async () => reg;
  reg.update = async () => {
    updates++;
  };
  class Channel {
    constructor() {
      this.port1 = { close() {} };
      this.port2 = {
        postMessage: (data) =>
          queueMicrotask(() => this.port1.onmessage({ data })),
      };
    }
  }
  worker.postMessage = (m, p) => {
    if (m.type === "UPDATE_STATUS")
      p?.[0].postMessage({ revision: "new", phase: "ready", clients });
    else if (m.type === "ACTIVATE_UPDATE") {
      assert.ok(flushes);
      sw.controller = worker;
      sw.emit("controllerchange");
    }
  };
  const updater = createUpdater({
    serviceWorker: sw,
    storage: {
      getItem: (k) => saved.get(k),
      setItem: (k, v) => saved.set(k, v),
      removeItem: (k) => saved.delete(k),
    },
    onState: (state, detail) => states.push({ state, detail }),
    flush: async () => {
      flushes++;
      if (failFlush) throw Error("disk full");
    },
    reload: () => reloads++,
    timeout,
    environment: { navigator: { onLine: !offline }, MessageChannel: Channel },
  });
  return {
    updater,
    sw,
    reg,
    worker,
    states,
    saved,
    get updates() {
      return updates;
    },
    get reloads() {
      return reloads;
    },
  };
}
test("one click deduplicates, latest version does not reload", async () => {
  const a = setup(),
    p = a.updater.run();
  assert.equal(a.updater.run(), p);
  await p;
  assert.equal(a.updates, 1);
  assert.equal(a.reloads, 0);
  assert.equal(a.states.at(-1).state, "current");
});
test("waiting update flushes and verifies actual active revision after reload", async () => {
  const a = setup({ waiting: true });
  await a.updater.run();
  assert.equal(a.reloads, 1);
  assert.equal(await a.updater.verify(), true);
  assert.equal(await a.updater.verify(), false);
  a.saved.set("second-brain-update-pending", "wrong");
  await assert.rejects(a.updater.verify());
  assert.equal(a.saved.get("second-brain-update-pending"), "wrong");
});
test("download progress, failures, timeouts and multiple clients do not produce false success", async () => {
  const a = setup({ installing: true });
  const p = a.updater.run();
  await new Promise((r) => setImmediate(r));
  a.sw.emit("message", {
    source: a.worker,
    data: { type: "UPDATE_PROGRESS", completed: 2, total: 5 },
  });
  assert.equal(a.states.at(-1).detail.completed, 2);
  a.worker.state = "installed";
  a.worker.emit("statechange");
  await p;
  assert.equal(a.reloads, 1);
  for (const config of [
    { offline: true },
    { waiting: true, clients: 2 },
    { waiting: true, failFlush: true },
    { installing: true, timeout: 10 },
  ]) {
    const b = setup(config);
    await b.updater.run();
    assert.equal(b.states.at(-1).state, "error");
    assert.equal(b.reloads, 0);
  }
  const c = setup();
  c.reg.update = async () => {
    throw Error("network");
  };
  await c.updater.run();
  assert.equal(c.states.at(-1).state, "error");
  c.reg.update = async () => {};
  await c.updater.run();
  assert.equal(c.states.at(-1).state, "current");
});
