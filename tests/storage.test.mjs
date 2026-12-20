import test from "node:test";
import assert from "node:assert/strict";
import { indexedDB } from "fake-indexeddb";
import { openStore } from "../src/modules/book-to-action/data/storage.js";
import { parseBackup } from "../src/modules/book-to-action/domain/model.js";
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

test("recall follows its book through trash and JSON restore without changing other books or drafts", async () => {
  const db = await openStore();
  const draft = await db.getDraft();
  const book = { type: "book", title: "MBA", progress: 5, total: 200 };
  const q = { id: "q", chapter: "1", page: "5", prompt: "กฎของตลาดคืออะไร?" };
  const backup = data => parseBackup(JSON.stringify({ format: "second-brain", version: 2, data }));
  await db.change(s => s.sources.push({ ...book, id: "A" }, { ...book, id: "B", title: "Other" }));
  const legacy = backup(db.read());
  await db.change(s => {
    s.sources[0].recallQuestions = [q];
    s.sources[0].deletedAt = new Date().toISOString();
  });
  const saved = backup(db.read());
  await db.replace(legacy);
  assert.equal(db.read().sources[0].recallQuestions, undefined);
  await db.replace(saved);
  await db.change(s => delete s.sources[0].deletedAt);
  await db.reload();
  assert.deepEqual(db.read().sources[0].recallQuestions, [q]);
  assert.deepEqual(db.read().sources[1], legacy.sources[1]);
  assert.deepEqual(await db.getDraft(), draft);
  saved.sources[0].recallQuestions[0].answer = "private";
  assert.throws(() => backup(saved), /โจทย์/);
});

test("linked questions restore even with missing highlights, reject extra fields and invalid references", async () => {
  const {fresh,validate} = await import("../src/modules/book-to-action/domain/model.js");
  const s=fresh();
  const q={id:"q",prompt:"Recall?",page:"",chapter:"A",highlightId:"gone"};
  s.sources.push({id:"s",title:"B",type:"book",progress:0,total:0,recallQuestions:[q]});
  assert.deepEqual(parseBackup(JSON.stringify(validate(s))),s);
  for(const highlightId of [false,null," ",1,{}]){
    q.highlightId=highlightId;
    assert.throws(()=>validate(s),/โจทย์/);
  }
  q.highlightId="gone";
  q.answer="private";
  assert.throws(()=>validate(s),/โจทย์/);
});

test("permanent removal preserves independent notes, active cards, questions and valid backups",async()=>{
  const {fresh,validate,purgeTrash,trashItems}=await import("../src/modules/book-to-action/domain/model.js");
  const s=fresh();
  const deleted={title:"trash",deletedAt:"2026-12-20"};
  s.sources.push({id:"s",...deleted},{id:"keep",title:"live",recallQuestions:[{id:"q",prompt:"?",chapter:"1",page:"",highlightId:"h"}]});
  s.journals.push({id:"h",sourceId:"keep",entryType:"highlight",...deleted},{id:"j",title:"note",sourceId:"s"});
  s.concepts.push({id:"c",...deleted},{id:"k",title:"idea",journalId:"h"});
  s.links.push({id:"l",from:"k",to:"c"});
  s.projects.push({id:"p",...deleted},{id:"p2",title:"active",conceptIds:["c","k"]});
  s.actions.push({id:"a",title:"live",status:"doing",projectId:"p",conceptId:"c"});
  const card={title:"test",answer:"kept",stage:0,due:"2026-12-20",conceptId:"c"};
  s.cards.push({...card,id:"1"},{...card,id:"2",...deleted});
  s.events.push({id:"e",cardId:"2"},{id:"f",cardId:"1"});
  validate(s);
  purgeTrash(s,trashItems(s,"journals","h"));
  assert.equal(validate(s).sources[1].recallQuestions.length,1);
  assert.equal(s.concepts[1].journalId,undefined);
  assert.equal(trashItems(s).length,4);
  purgeTrash(s,trashItems(s));
  assert.deepEqual(parseBackup(JSON.stringify(s)),s);
  assert.equal(s.sources[0].id,"keep");
  assert.equal(s.journals[0].sourceId,undefined);
  assert.equal(s.cards[0].answer,"kept");
  assert.equal(s.events.length,1);
  assert.deepEqual(s.projects[0].conceptIds,["k"]);
  assert.equal(s.links.length,0);
  assert.equal(trashItems(s).length,0);
});
