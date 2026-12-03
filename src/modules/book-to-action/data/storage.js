import { fresh, validate, migrate, kinds } from "../domain/model.js";
const NAME = "second-brain-v2";
const req = (r) =>
  new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const done = (t) =>
  new Promise((ok, no) => {
    t.oncomplete = ok;
    t.onabort = () => no(t.error || Error("ข้อมูลเปลี่ยนจากอีกแท็บ กรุณาโหลดใหม่"));
    t.onerror = () => {};
  });
export async function openStore() {
  const o = indexedDB.open(NAME, 1);
  o.onupgradeneeded = () => {
    for (const k of ["meta", "drafts", ...kinds])
      o.result.createObjectStore(k, { keyPath: "id" });
  };
  o.onblocked = () => window.dispatchEvent(new CustomEvent("store-blocked"));
  const db = await req(o);
  db.onversionchange = () => {
    db.close();
    window.dispatchEvent(new CustomEvent("store-blocked"));
  };
  async function read() {
    const t = db.transaction(["meta", ...kinds]);
    const end = done(t);
    const m = await req(t.objectStore("meta").get("state"));
    if (!m) {
      await end;
      return null;
    }
    const s = { ...m };
    delete s.id;
    await Promise.all(
      kinds.map(async (k) => (s[k] = await req(t.objectStore(k).getAll()))),
    );
    await end;
    return validate(s);
  }
  async function write(next, expected, replacementDraft = undefined) {
    validate(next);
    const t = db.transaction(
      ["meta", ...kinds, ...(replacementDraft === undefined ? [] : ["drafts"])],
      "readwrite",
    );
    const end = done(t);
    const m = t.objectStore("meta").get("state");
    m.onsuccess = () => {
      if ((m.result?.revision ?? null) !== expected) {
        t.abort();
        return;
      }
      const meta = { ...next, id: "state" };
      for (const k of kinds) {
        delete meta[k];
        const store = t.objectStore(k);
        const all = store.getAll();
        all.onsuccess = () => {
          const current = new Map(all.result.map((r) => [r.id, r]));
          for (const r of next[k]) {
            if (JSON.stringify(current.get(r.id)) !== JSON.stringify(r))
              store.put(r);
            current.delete(r.id);
          }
          for (const id of current.keys()) store.delete(id);
        };
      }
      t.objectStore("meta").put(meta);
      if (replacementDraft !== undefined) {
        const drafts = t.objectStore("drafts");
        drafts.clear();
        if (replacementDraft) drafts.put({ ...replacementDraft, id: "editor" });
      }
    };
    await end;
  }
  let state = await read();
  if (!state) {
    if (localStorage.getItem("sb-initialized"))
      throw Error("ไม่พบฐานข้อมูลที่เคยใช้งาน กรุณากู้คืนจากสำรอง");
    const legacy = localStorage.getItem("book-to-action-v1");
    state = legacy ? migrate(JSON.parse(legacy)) : fresh();
    await write(state, null);
    state = await read();
    localStorage.setItem("sb-initialized", "yes");
  }
  let chain = Promise.resolve();
  const channel =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel("sb-data")
      : null;
  channel &&
    (channel.onmessage = () =>
      window.dispatchEvent(new CustomEvent("store-changed")));
  function enqueue(work) {
    const p = chain.then(work);
    chain = p.catch(() => {});
    return p;
  }
  return {
    read: () => structuredClone(state),
    reload: async () => (state = await read()),
    change: (fn) =>
      enqueue(async () => {
        const next = structuredClone(state);
        fn(next);
        next.revision++;
        await write(next, state.revision);
        state = next;
        channel?.postMessage(next.revision);
        return structuredClone(state);
      }),
    replace: (next, replacementDraft = undefined) =>
      enqueue(async () => {
        next = structuredClone(validate(next));
        next.revision = state.revision + 1;
        await write(next, state.revision, replacementDraft);
        state = next;
        channel?.postMessage(next.revision);
        return structuredClone(state);
      }),
    flush: () => chain,
    async draft(value) {
      const t = db.transaction("drafts", "readwrite");
      const end = done(t);
      value
        ? t.objectStore("drafts").put({ ...value, id: "editor" })
        : t.objectStore("drafts").delete("editor");
      await end;
    },
    async getDraft() {
      return req(db.transaction("drafts").objectStore("drafts").get("editor"));
    },
    async raw() {
      const out = {};
      for (const k of ["meta", "drafts", ...kinds])
        out[k] = await req(db.transaction(k).objectStore(k).getAll());
      return out;
    },
  };
}
