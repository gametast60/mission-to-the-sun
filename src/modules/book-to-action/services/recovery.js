import { kinds, validate } from "../domain/model.js";
const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
async function connect() {
  const r = indexedDB.open("second-brain-v2", 1);
  r.onupgradeneeded = () => {
    for (const k of ["meta", "drafts", ...kinds])
      r.result.createObjectStore(k, { keyPath: "id" });
  };
  return request(r);
}
export async function rawRecovery() {
  const db = await connect();
  try {
    const data = {};
    for (const k of ["meta", "drafts", ...kinds])
      data[k] = await request(db.transaction(k).objectStore(k).getAll());
    return { data, legacy: localStorage.getItem("book-to-action-v1") };
  } finally {
    db.close();
  }
}
export async function recover(data) {
  validate(data);
  const db = await connect();
  try {
    await new Promise((resolve, reject) => {
      const t = db.transaction(["meta", "drafts", ...kinds], "readwrite");
      t.oncomplete = resolve;
      t.onabort = () => reject(t.error || Error("กู้คืนไม่สำเร็จ"));
      t.onerror = () => {};
      const meta = { ...data, id: "state" };
      for (const k of kinds) {
        delete meta[k];
        t.objectStore(k).clear();
        for (const r of data[k]) t.objectStore(k).put(r);
      }
      t.objectStore("drafts").clear();
      t.objectStore("meta").put(meta);
    });
    localStorage.setItem("sb-initialized", "yes");
  } finally {
    db.close();
  }
}
