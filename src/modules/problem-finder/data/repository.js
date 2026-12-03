import {
  request,
  transactionDone,
} from "../../../platform/storage/indexed-db.js";
import { fresh, validate } from "../domain/model.js";
export async function openRepository({ idb = indexedDB } = {}) {
  const opening = idb.open("problem-finder-v1", 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore("state");
  const db = await request(opening);
  db.onversionchange = () => db.close();
  const read = async () => {
    const t = db.transaction("state");
    const end = transactionDone(t);
    const value = await request(t.objectStore("state").get("current"));
    await end;
    return value ? validate(value) : fresh();
  };
  let state;
  try {
    state = await read();
  } catch (error) {
    db.close();
    throw error;
  }
  let chain = Promise.resolve();
  function update(mutator) {
    const job = chain.then(async () => {
      const next = structuredClone(state);
      mutator(next);
      validate(next);
      const t = db.transaction("state", "readwrite"),
        end = transactionDone(t);
      const store = t.objectStore("state"),
        r = store.get("current");
      r.onsuccess = () => {
        if ((r.result?.revision ?? 0) !== state.revision) {
          t.abort();
          return;
        }
        next.revision = state.revision + 1;
        store.put(next, "current");
      };
      await end;
      state = next;
      return structuredClone(state);
    });
    chain = job.catch(() => {});
    return job;
  }
  return {
    read: () => structuredClone(state),
    update,
    flush: () => chain,
    reload: async () => {
      await chain;
      state = await read();
      return structuredClone(state);
    },
    replace: (data) =>
      update((s) =>
        Object.assign(s, structuredClone(validate(data)), {
          revision: s.revision,
        }),
      ),
    close: () => db.close(),
  };
}
