import {
  request,
  transactionDone,
} from "../../../platform/storage/indexed-db.js";
import { validate } from "../domain/model.js";
async function connect(idb) {
  const r = idb.open("problem-finder-v1", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("state");
  return request(r);
}
export async function rawProblems(idb = indexedDB) {
  const db = await connect(idb);
  try {
    return await request(
      db.transaction("state").objectStore("state").get("current"),
    );
  } finally {
    db.close();
  }
}
export async function recoverProblems(data, idb = indexedDB) {
  const next = structuredClone(validate(data)),
    db = await connect(idb);
  try {
    const t = db.transaction("state", "readwrite"),
      end = transactionDone(t),
      store = t.objectStore("state"),
      r = store.get("current");
    r.onsuccess = () => {
      next.revision =
        Math.max(
          Number.isInteger(r.result?.revision) ? r.result.revision : 0,
          next.revision,
        ) + 1;
      store.put(next, "current");
    };
    await end;
  } finally {
    db.close();
  }
}
