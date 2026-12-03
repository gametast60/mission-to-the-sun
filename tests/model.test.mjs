import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  validate,
  migrate,
  parseBackup,
  rate,
  validDate,
  markdown,
} from "../src/modules/book-to-action/domain/model.js";
test("legacy migration retains note, relationships and due dates", () => {
  const old = {
    books: [{ id: "b", name: "Book", total: 100, progress: 20 }],
    notes: [
      {
        id: "a",
        bookId: "b",
        title: "A",
        recall: "Meaning",
        links: ["c"],
        stage: 3,
        due: "2026-12-20",
      },
      {
        id: "c",
        bookId: "b",
        title: "C",
        recall: "Other",
        links: [],
        stage: 0,
        due: "2026-12-05",
      },
    ],
    actions: [{ id: "x", noteId: "a", title: "Try", status: "planned" }],
    reflections: [{ date: "2026-12-01", text: "Reflection" }],
  };
  const before = JSON.stringify(old),
    s = migrate(old);
  assert.equal(JSON.stringify(old), before);
  assert.equal(s.cards[0].due, "2026-12-20");
  assert.equal(s.links[0].to, "c");
  assert.equal(s.actions[0].conceptId, "a");
  assert.equal(s.reflections[0].body, "Reflection");
  assert.equal(parseBackup(JSON.stringify(old)).journals.length, 2);
});
test("validation rejects duplicate IDs, dangling links and dates", () => {
  let s = fresh();
  s.concepts = [
    { id: "a", title: "A" },
    { id: "a", title: "B" },
  ];
  assert.throws(() => validate(s));
  s = fresh();
  s.links = [{ id: "l", from: "a", to: "b" }];
  assert.throws(() => validate(s));
  assert.equal(validDate("2026-02-31"), false);
});
test("review schedule preserves stage rules and export includes project results", () => {
  assert.equal(rate({ stage: 4 }, 2).stage, 4);
  assert.equal(rate({ stage: 4 }, 0).stage, 0);
  const s = fresh();
  s.projects = [{ id: "p", title: "Project", body: "Result" }];
  assert.match(markdown(s), /Result/);
  assert.deepEqual(
    parseBackup(JSON.stringify({ format: "second-brain", data: s })),
    s,
  );
});
