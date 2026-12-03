import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB } from "fake-indexeddb";
import { openStore } from "../src/modules/book-to-action/data/storage.js";
globalThis.indexedDB = indexedDB;
globalThis.BroadcastChannel = undefined;
globalThis.window = new EventTarget();
const map = new Map();
globalThis.localStorage = {
  getItem: (k) => map.get(k) ?? null,
  setItem: (k, v) => map.set(k, v),
};
test("atomic writes, persisted drafts, stale tab rejection and restore", async () => {
  const a = await openStore(),
    b = await openStore();
  await a.change((s) => s.sources.push({ id: "b", title: "Book" }));
  await assert.rejects(
    b.change((s) => s.sources.push({ id: "other", title: "Other" })),
  );
  assert.equal(a.read().sources.length, 1);
  await a.draft({
    kind: "inbox",
    record: { id: "draft", title: "Draft", body: "long thought" },
  });
  assert.equal((await a.getDraft()).record.body, "long thought");
  const copy = a.read();
  copy.sources = [];
  const restoredDraft = {
    kind: "inbox",
    record: { id: "restored", title: "restored", body: "restored draft" },
  };
  await a.replace(copy, restoredDraft);
  assert.equal(a.read().sources.length, 0);
  assert.equal((await a.getDraft()).record.body, "restored draft");
  await a.reload();
  assert.equal(a.read().sources.length, 0);
});
