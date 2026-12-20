export const kinds = [
  "sources",
  "journals",
  "concepts",
  "links",
  "projects",
  "actions",
  "cards",
  "events",
  "reflections",
  "inbox",
];
export const uid = () => crypto.randomUUID();
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export const fresh = () => ({
  schema: 2,
  revision: 0,
  settings: { theme: "light", size: "normal" },
  ...Object.fromEntries(kinds.map((k) => [k, []])),
});
export function validate(s) {
  if (!s || s.schema !== 2 || !Number.isInteger(s.revision) || s.revision < 0)
    throw Error("รุ่นข้อมูลไม่รองรับ");
  if (
    !s.settings ||
    !["light", "dark"].includes(s.settings.theme) ||
    !["normal", "large"].includes(s.settings.size)
  )
    throw Error("การตั้งค่าไม่ถูกต้อง");
  for (const k of kinds) {
    if (!Array.isArray(s[k])) throw Error("ข้อมูล " + k + " ไม่ถูกต้อง");
    const ids = new Set();
    for (const r of s[k]) {
      if (!r || typeof r.id !== "string" || !r.id || ids.has(r.id))
        throw Error("ID ซ้ำหรือไม่ถูกต้องใน " + k);
      ids.add(r.id);
      if (k !== "events" && k !== "links" && typeof r.title !== "string")
        throw Error("ไม่มีชื่อใน " + k);
    }
  }
  const has = (k, id) => s[k].some((r) => r.id === id);
  for (const { recallQuestions } of s.sources) {
    if (recallQuestions === undefined) continue;
    const ids = new Set();
    if (!Array.isArray(recallQuestions)) throw Error("รายการโจทย์ไม่ถูกต้อง");
    for (const q of recallQuestions) {
      const fields = ["id", "chapter", "page", "prompt"];
      if (!q || !fields.every((key) => typeof q[key] === "string") ||
          Object.keys(q).some((key) => key !== "highlightId" && !fields.includes(key)) ||
          ("highlightId" in q && (typeof q.highlightId !== "string" || !q.highlightId.trim())) ||
          !q.id || ids.has(q.id) || !q.prompt.trim() || !q.chapter.trim())
        throw Error("ข้อมูลโจทย์ไม่ถูกต้อง");
      ids.add(q.id);
    }
  }
  for (const source of s.sources)
    if (
      source.type === "book" &&
      (!Number.isInteger(source.progress) ||
        source.progress < 0 ||
        !Number.isInteger(source.total) ||
        source.total < 0 ||
        (source.total && source.progress > source.total))
    )
      throw Error("จำนวนหน้าไม่ถูกต้อง");
  for (const k of ["journals", "reflections"])
    for (const r of s[k])
      if (r.date && !validDate(r.date)) throw Error("วันที่ไม่ถูกต้อง");
  for (const p of s.projects)
    if (p.conceptIds && !Array.isArray(p.conceptIds))
      throw Error("รายการแนวคิดของโปรเจ็กต์ไม่ถูกต้อง");
  for (const j of s.journals)
    if (j.sourceId && !has("sources", j.sourceId))
      throw Error("ไม่พบแหล่งที่มาของบันทึก");
  for (const c of s.concepts)
    if (c.journalId && !has("journals", c.journalId))
      throw Error("ไม่พบบันทึกต้นทาง");
  for (const l of s.links)
    if (!has("concepts", l.from) || !has("concepts", l.to) || l.from === l.to)
      throw Error("ลิงก์แนวคิดไม่ถูกต้อง");
  for (const a of s.actions) {
    if (!["planned", "doing", "done"].includes(a.status))
      throw Error("สถานะการทดลองไม่ถูกต้อง");
    if (a.due && !validDate(a.due)) throw Error("วันที่ทดลองไม่ถูกต้อง");
    if (a.conceptId && !has("concepts", a.conceptId))
      throw Error("ไม่พบแนวคิดต้นทาง");
    if (a.projectId && !has("projects", a.projectId))
      throw Error("ไม่พบโปรเจ็กต์");
  }
  for (const p of s.projects)
    if ((p.conceptIds || []).some((id) => !has("concepts", id)))
      throw Error("โปรเจ็กต์อ้างอิงแนวคิดที่ไม่มี");
  for (const c of s.cards) {
    if (
      (c.conceptId !== null && !has("concepts", c.conceptId)) ||
      !Number.isInteger(c.stage) ||
      c.stage < 0 ||
      c.stage > 4 ||
      !validDate(c.due)
    )
      throw Error("ข้อมูลการทบทวนไม่ถูกต้อง");
  }
  for (const e of s.events)
    if (!has("cards", e.cardId)) throw Error("ประวัติทบทวนไม่มีการ์ดต้นทาง");
  return s;
}
// Only records visible in this module's trash can be selected for permanent removal.
export function trashItems(s, kind, id) {
  return kinds.filter(k => k !== "links" && k !== "events" && (!kind || kind === k))
    .flatMap(k => s[k].filter(r => r.deletedAt && (!kind || r.id === id))
      .map(record => ({kind:k, record})));
}
export function purgeTrash(s, items) {
  const removed = Object.fromEntries(kinds.map(k => [k, new Set()]));
  const selected = Object.fromEntries(kinds.map(k => [k, new Set()]));
  for (const {kind, record} of items) selected[kind].add(record.id);
  for (const {kind, record} of trashItems(s))
    if (selected[kind].has(record.id)) removed[kind].add(record.id);
  for (const k of kinds) if (removed[k].size)
    s[k] = s[k].filter(r => !removed[k].has(r.id));
  for (const j of s.journals) if (removed.sources.has(j.sourceId)) delete j.sourceId;
  for (const c of s.concepts) if (removed.journals.has(c.journalId)) delete c.journalId;
  for (const a of s.actions) {
    if (removed.concepts.has(a.conceptId)) delete a.conceptId;
    if (removed.projects.has(a.projectId)) delete a.projectId;
  }
  for (const p of s.projects) if (p.conceptIds)
    p.conceptIds = p.conceptIds.filter(id => !removed.concepts.has(id));
  for (const c of s.cards) if (removed.concepts.has(c.conceptId)) c.conceptId = null;
  s.links = s.links.filter(l => !removed.concepts.has(l.from) && !removed.concepts.has(l.to));
  s.events = s.events.filter(e => !removed.cards.has(e.cardId));
}
export function validDate(s) {
  return (
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function migrate(old) {
  if (
    !old ||
    !["books", "notes", "actions", "reflections"].every((k) =>
      Array.isArray(old[k]),
    )
  )
    throw Error("ไฟล์เก่าไม่ถูกต้อง");
  const s = fresh();
  s.sources = old.books.map((b) => ({ ...b, title: b.name, type: "book" }));
  s.journals = old.notes.map((n) => ({
    ...n,
    sourceId: n.bookId,
    body: n.recall || "",
    title: n.title,
  }));
  s.concepts = old.notes.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.understand || n.recall || "",
    journalId: n.id,
    tags: n.tags || "",
    summary: "",
    createdAt: n.date,
  }));
  s.links = old.notes.flatMap((n) =>
    (n.links || []).map((to) => ({
      id: uid(),
      from: n.id,
      to,
      type: "related",
      reason: "เชื่อมโยงจากแอปเดิม",
    })),
  );
  s.actions = old.actions.map((a) => ({
    ...a,
    conceptId: a.noteId || "",
    projectId: "",
  }));
  s.cards = old.notes.map((n) => ({
    id: uid(),
    title: n.question || n.title,
    answer: [n.recall, n.understand].filter(Boolean).join("\n"),
    conceptId: n.id,
    stage: n.stage ?? 0,
    due: n.due,
  }));
  s.reflections = old.reflections.map((r) => ({
    ...r,
    id: uid(),
    title: r.date,
    body: r.text,
  }));
  return validate(s);
}
export function parseBackup(text) {
  const x = JSON.parse(text, (key, value) => {
    if (["__proto__", "constructor", "prototype"].includes(key))
      throw Error("ไฟล์มีคีย์ไม่ปลอดภัย");
    return value;
  });
  if (x?.format === "second-brain" && x.draft) {
    const d = x.draft;
    if (
      ![
        "sources",
        "journals",
        "concepts",
        "projects",
        "actions",
        "cards",
        "reflections",
        "inbox",
      ].includes(d.kind) ||
      !d.record ||
      typeof d.record.id !== "string"
    )
      throw Error("ร่างในไฟล์สำรองไม่ถูกต้อง");
  }
  return x.format === "second-brain"
    ? validate(x.data)
    : x.schema === 2
      ? validate(x)
      : migrate(x);
}
export function rate(card, score) {
  return {
    ...card,
    stage: score === 0 ? 0 : score === 1 ? 1 : Math.min(4, card.stage + 1),
    due: day(
      [1, 3, 7, 14, 30][
        score === 0 ? 0 : score === 1 ? 1 : Math.min(4, card.stage + 1)
      ],
    ),
  };
}
export function markdown(s) {
  return (
    "# Second Brain\n\n" +
    kinds
      .filter((k) => !["links", "events"].includes(k))
      .map(
        (k) =>
          "## " +
          k +
          "\n\n" +
          s[k]
            .filter((r) => !r.deletedAt)
            .map(
              (r) =>
                "### " +
                r.title +
                "\n\n" +
                Object.entries(r)
                  .filter(([key]) => !["id", "title"].includes(key))
                  .map(
                    ([key, v]) =>
                      `${key}: ${Array.isArray(v) ? v.join(", ") : v}`,
                  )
                  .join("\n\n"),
            )
            .join("\n\n"),
      )
      .join("\n\n")
  );
}
export function readingPosition(record) {
  return [
    record.chapter && "บท " + record.chapter,
    record.pageNumber && "หน้า " + record.pageNumber,
  ].filter(Boolean).join(" · ") || record.pages || "";
}
export function readingType(record) {
  return ["highlight", "bookmark"].includes(record.entryType)
    ? record.entryType
    : "note";
}
export function prepareReadingEntry(record, source) {
  const type = readingType(record);
  if (type === "note") return record;
  if (!source || source.deletedAt || source.type !== "book")
    throw Error("กรุณาเลือกหนังสือที่ยังอยู่ในคลัง");
  for (const key of ["chapter", "pageNumber", "body", "remark"])
    record[key] = String(record[key] ?? "").trim();
  if (type === "highlight" && !record.body)
    throw Error("กรุณากรอกข้อความที่ต้องการไฮไลต์");
  if (type === "bookmark" && !record.chapter && !record.pageNumber)
    throw Error("ใส่เลขหน้าหรือบทอย่างน้อยหนึ่งอย่าง");
  record.title = type === "highlight"
    ? record.body.replace(/\s+/g, " ").slice(0, 72)
    : "คั่นหน้า · " + readingPosition(record);
  return record;
}
