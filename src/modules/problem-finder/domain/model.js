import { localDate, parseJson } from "../../../shared/utils/text.js";
export const protocols = [
  {
    name: "Observe · สังเกต",
    question: "พบปัญหาอะไร?",
    hint: "พบที่ไหน ใครได้รับผลกระทบ และตอนนี้เขาจัดการอย่างไร?",
  },
  {
    name: "Question · ตั้งคำถาม",
    question: "ทำไมจึงเกิดปัญหานี้?",
    hint: "ทำไมคนยอมทนกับปัญหานี้ และวิธีรับมือเดิมมีข้อจำกัดอะไร?",
  },
  {
    name: "Investigate · วิเคราะห์",
    question: "ตรวจพบอะไร และมีหลักฐานอะไร?",
    hint: "เกิดบ่อยแค่ไหน เสียเวลา เงิน หรือความสะดวกเพียงใด? แยกข้อสันนิษฐานออกจากสิ่งที่พบจริง",
  },
  {
    name: "Evaluate · ประเมิน",
    question: "ควรศึกษาปัญหานี้ต่อไหม เพราะอะไร?",
    hint: "ปัญหาสำคัญกับใคร ยังขาดข้อมูลอะไร และจะตรวจสอบอะไรต่อ?",
  },
];
export const fresh = () => ({
  schema: 1,
  revision: 0,
  entries: [],
  drafts: [],
});
export const newEntry = () => ({
  id: crypto.randomUUID(),
  title: "",
  date: localDate(),
  answers: ["", "", "", ""],
  unknown: [false, false, false, false],
  review: false,
  createdAt: new Date().toISOString(),
});
const dateValid = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
export function validateEntry(e, draft = false) {
  if (
    !e ||
    typeof e.id !== "string" ||
    !e.id ||
    typeof e.title !== "string" ||
    (!draft && !e.title.trim())
  )
    throw Error("ชื่อหรือ ID ปัญหาไม่ถูกต้อง");
  if (typeof e.date !== "string" || (e.date && !dateValid(e.date)))
    throw Error("วันที่ปัญหาไม่ถูกต้อง");
  if (
    !Array.isArray(e.answers) ||
    e.answers.length !== 4 ||
    e.answers.some((a) => typeof a !== "string")
  )
    throw Error("คำตอบต้องมี 4 ขั้น");
  if (
    !Array.isArray(e.unknown) ||
    e.unknown.length !== 4 ||
    e.unknown.some((a) => typeof a !== "boolean") ||
    typeof e.review !== "boolean"
  )
    throw Error("รูปแบบปัญหาไม่ถูกต้อง");
  for (const key of ["createdAt", "updatedAt", "deletedAt"])
    if (
      e[key] !== undefined &&
      (typeof e[key] !== "string" || Number.isNaN(Date.parse(e[key])))
    )
      throw Error("เวลาบันทึกไม่ถูกต้อง");
  return e;
}
export function validate(s) {
  if (!s || s.schema !== 1 || !Number.isInteger(s.revision) || s.revision < 0)
    throw Error("รุ่นข้อมูลค้นหาปัญหาไม่รองรับ");
  for (const key of ["entries", "drafts"]) {
    if (!Array.isArray(s[key])) throw Error("ข้อมูลค้นหาปัญหาไม่ถูกต้อง");
    const ids = new Set();
    for (const entry of s[key]) {
      validateEntry(entry, key === "drafts");
      if (ids.has(entry.id)) throw Error("ID ปัญหาซ้ำ");
      ids.add(entry.id);
    }
  }
  return s;
}
export function completeEntry(draft) {
  const e = structuredClone(validateEntry(draft, true));
  if (!e.answers[0].trim()) throw Error("ระบุปัญหาที่พบในขั้นสังเกตก่อน");
  if (e.answers.some((a, i) => !a.trim() && !e.unknown[i]))
    throw Error("ตอบแต่ละขั้น หรือทำเครื่องหมายว่ายังไม่ทราบ");
  e.title = e.title.trim() || e.answers[0].trim().slice(0, 100);
  e.updatedAt = new Date().toISOString();
  return validateEntry(e);
}
export function backup(s) {
  return {
    format: "problem-finder",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: structuredClone(validate(s)),
  };
}
export function parseBackup(text) {
  const x = parseJson(text);
  if (x?.format !== "problem-finder" || x.version !== 1)
    throw Error("เลือกไฟล์สำรองของค้นหาปัญหาเท่านั้น");
  return validate(x.data);
}
export function importLegacy(text) {
  const x = parseJson(text);
  if (
    !x ||
    x.version !== 1 ||
    !Array.isArray(x.entries) ||
    !Number.isInteger(x.cycle) ||
    !Number.isInteger(x.completedDays)
  )
    throw Error("ไฟล์ไม่ใช่ Problem Finding MVP เดิม");
  const convert = (e, isDraft = false) => {
    if (!e || (!isDraft && (typeof e.id !== "string" || !e.id)))
      throw Error("ID ข้อมูลต้นทางไม่ถูกต้อง");
    const createdAt =
      typeof e.createdAt === "string" && !Number.isNaN(Date.parse(e.createdAt))
        ? e.createdAt
        : undefined;
    const id = isDraft
      ? `legacy-draft:${createdAt || "undated"}`
      : `legacy:${e.id}`;
    return validateEntry(
      {
        id,
        title: isDraft
          ? ""
          : e.answers?.[0]?.trim().slice(0, 100) || "ปัญหาจากแอปเดิม",
        date: createdAt ? createdAt.slice(0, 10) : "",
        answers: e.answers,
        unknown: e.unknown,
        review: !!e.review,
        ...(createdAt ? { createdAt } : {}),
        legacy: structuredClone(e),
      },
      isDraft,
    );
  };
  return validate({
    schema: 1,
    revision: 0,
    entries: x.entries.map((e) => convert(e)),
    drafts: x.draft ? [convert(x.draft, true)] : [],
  });
}
export function mergeImported(current, incoming) {
  validate(incoming);
  const next = structuredClone(validate(current));
  let added = 0,
    skipped = 0;
  for (const key of ["entries", "drafts"])
    for (const e of incoming[key]) {
      const existing = next[key].find((r) => r.id === e.id);
      if (existing) {
        if (JSON.stringify(existing.legacy) !== JSON.stringify(e.legacy))
          throw Error(
            "รายการต้นทางเดิมมีการเปลี่ยนแปลง กรุณาตรวจไฟล์ก่อนนำเข้า ไม่ได้เขียนทับข้อมูล",
          );
        skipped++;
        continue;
      }
      // A previously imported draft may already have become a saved entry.
      if (key === "drafts" && next.entries.some((r) => r.id === e.id)) {
        skipped++;
        continue;
      }
      next[key].push(structuredClone(e));
      added++;
    }
  return { data: validate(next), added, skipped };
}
