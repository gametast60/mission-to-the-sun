import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import {
  fresh,
  newEntry,
  completeEntry,
  backup,
  parseBackup,
  importLegacy,
  mergeImported,
} from "../src/modules/problem-finder/domain/model.js";
import { openRepository } from "../src/modules/problem-finder/data/repository.js";
import { createProblemService } from "../src/modules/problem-finder/services/problems.js";
import {
  rawProblems,
  recoverProblems,
} from "../src/modules/problem-finder/services/recovery.js";
import {
  request,
  transactionDone,
} from "../src/platform/storage/indexed-db.js";
const entry = () => ({
  ...newEntry(),
  title: "รอคิวนาน",
  answers: ["คิวชำระเงินยาว", "ช่องบริการไม่พอ", "จับเวลา 20 นาที", "ควรดูช่วงเวลาอื่น"],
  unknown: [false, false, false, false],
});
const legacy = () => ({
  version: 1,
  cycle: 3,
  completedDays: 12,
  entries: [
    {
      id: "old",
      answers: ["ปัญหาเดิม", "เหตุผล", "", "สำคัญ"],
      unknown: [false, false, true, false],
      review: true,
      createdAt: "2026-11-01T10:00:00.000Z",
      cycle: 3,
      day: 12,
    },
  ],
  draft: {
    answers: ["ร่างเดิม", "", "", ""],
    unknown: [false, false, false, false],
    createdAt: "2026-11-02T10:00:00.000Z",
  },
});
test("problem completion requires observation and allows explicit uncertainty without scores", () => {
  const d = newEntry();
  assert.throws(() => completeEntry(d));
  d.answers[0] = "สังเกต";
  d.unknown = [false, true, true, true];
  const result = completeEntry(d);
  assert.equal(result.title, "สังเกต");
  assert.equal(d.title, "");
  assert.equal(result.score, undefined);
});
test("backup round trip includes trash and multiple drafts, rejects wrong module and malformed files", () => {
  const s = fresh();
  s.entries.push({ ...entry(), deletedAt: new Date().toISOString() });
  s.drafts.push(newEntry(), newEntry());
  assert.deepEqual(parseBackup(JSON.stringify(backup(s))), s);
  assert.throws(() =>
    parseBackup(JSON.stringify({ format: "second-brain", data: s })),
  );
  const invalid = backup(s);
  invalid.data.entries[0].date = "2026-02-31";
  assert.throws(() => parseBackup(JSON.stringify(invalid)));
  assert.throws(() =>
    parseBackup('{"__proto__":{},"format":"problem-finder"}'),
  );
});
test("legacy import preserves answers, uncertainty and raw cycle metadata without challenge state", () => {
  const old = legacy(),
    copy = JSON.stringify(old),
    imported = importLegacy(copy);
  assert.deepEqual(imported.entries[0].answers, old.entries[0].answers);
  assert.equal(imported.entries[0].legacy.cycle, 3);
  assert.equal(imported.cycle, undefined);
  assert.equal(imported.drafts.length, 1);
  assert.equal(JSON.stringify(old), copy);
  const merged = mergeImported(fresh(), imported);
  assert.equal(merged.added, 2);
  assert.equal(mergeImported(merged.data, imported).added, 0);
  old.entries[0].answers[0] = "เปลี่ยนแล้ว";
  assert.throws(() =>
    mergeImported(merged.data, importLegacy(JSON.stringify(old))),
  );
});
test("separate repository commits drafts, completed records and restore atomically and rejects stale writers", async () => {
  const idb = new IDBFactory(),
    a = await openRepository({ idb }),
    b = await openRepository({ idb }),
    service = createProblemService(a);
  const d = entry();
  await service.saveDraft(d);
  assert.equal(a.read().drafts.length, 1);
  await assert.rejects(b.update((s) => s.drafts.push(newEntry())));
  assert.equal(b.read().drafts.length, 0);
  await service.save(d);
  assert.equal(a.read().entries.length, 1);
  assert.equal(a.read().drafts.length, 0);
  await service.trash(d.id);
  assert.ok(a.read().entries[0].deletedAt);
  await service.restore(d.id);
  assert.equal(a.read().entries[0].deletedAt, undefined);
  const snap = service.backup();
  await service.saveDraft(newEntry());
  await service.replace(snap.data);
  const reopened = await openRepository({ idb });
  assert.deepEqual(reopened.read(), a.read());
  assert.equal(reopened.read().drafts.length, 0);
  await assert.rejects(a.update((s) => s.entries.push({ ...d, id: d.id })));
  assert.equal(a.read().entries.length, 1);
  a.close();
  b.close();
  reopened.close();
});
test("invalid stored data is not silently reset and can be exported before explicit recovery", async () => {
  const idb = new IDBFactory(),
    a = await openRepository({ idb });
  await a.update((s) => s.entries.push(entry()));
  a.close();
  const opening = idb.open("problem-finder-v1", 1),
    db = await request(opening),
    t = db.transaction("state", "readwrite"),
    done = transactionDone(t);
  t.objectStore("state").put(
    { schema: 99, revision: 7, entries: ["keep this raw value"] },
    "current",
  );
  await done;
  db.close();
  await assert.rejects(openRepository({ idb }));
  assert.equal((await rawProblems(idb)).schema, 99);
  const good = fresh();
  good.drafts.push(newEntry());
  await recoverProblems(good, idb);
  const restored = await openRepository({ idb });
  assert.equal(restored.read().drafts.length, 1);
  assert.equal(restored.read().revision, 8);
  restored.close();
});
