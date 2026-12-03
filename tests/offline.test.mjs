import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
const source = fs.readFileSync(
  new URL("../tools/service-worker.template.js", import.meta.url),
  "utf8",
);
function setup(fail = false) {
  const handlers = {},
    deleted = [];
  const self = {
    registration: { scope: "https://example.test/books/" },
    location: { origin: "https://example.test" },
    addEventListener: (name, fn) => (handlers[name] = fn),
    clients: { matchAll: async () => [], claim: async () => {} },
    skipWaiting: async () => {},
  };
  const context = {
    self,
    URL,
    Request,
    CACHE: "second-brain-new",
    PREFIX: "second-brain-",
    FILES: ["index.html", "src/app/bootstrap.js"],
    caches: {
      open: async () => ({
        add: async () => {
          if (fail) throw Error("offline");
        },
      }),
      keys: async () => [
        "other-app",
        "second-brain-old1",
        "second-brain-old2",
        "second-brain-new",
      ],
      delete: async (k) => deleted.push(k),
    },
  };
  vm.runInNewContext(source, context);
  return { handlers, deleted };
}
test("required asset failure rejects installation, so old worker remains", async () => {
  const a = setup(true);
  let task;
  a.handlers.install({ waitUntil: (p) => (task = p) });
  await assert.rejects(task);
});
test("activation preserves another app cache and one previous revision", async () => {
  const a = setup();
  let task;
  a.handlers.activate({ waitUntil: (p) => (task = p) });
  await task;
  assert.deepEqual(a.deleted, ["second-brain-old1"]);
});
