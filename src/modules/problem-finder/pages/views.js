import { escapeHtml as esc } from "../../../shared/utils/text.js";
import { protocols } from "../domain/model.js";
export const button = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-pf="${action}" data-id="${esc(id)}">${label}</button>`;
export function home(state) {
  return `<div class="eyebrow">PROBLEM FINDER</div><h1>เริ่มจากสิ่งที่สงสัย</h1><p class="muted">เก็บปัญหาที่พบ แล้วค่อย ๆ ทำความเข้าใจด้วยความคิดของคุณเอง</p>
  <div class="hero"><h2>มีปัญหาอะไรที่อยากสำรวจ?</h2><p>สังเกต → ตั้งคำถาม → วิเคราะห์ → ประเมิน</p>${button("＋ บันทึกปัญหา", "new", "", "primary")}</div>
  ${state.drafts.length ? `<h2>ร่างที่เขียนค้างไว้</h2>${state.drafts.map((e) => `<article class="card"><h3>${esc(e.title || e.answers[0]?.slice(0, 80) || "ร่างปัญหา")}</h3><div class="row">${button("เขียนร่างต่อ", "resume", e.id)}${button("ทิ้งร่าง", "discard", e.id, "danger")}</div></article>`).join("")}` : ""}
  <div class="row"><a class="text-link" href="#problems/library">เปิดคลังปัญหา →</a><a class="text-link" href="#problems/pinned">รายการที่อยากศึกษาต่อ →</a></div>`;
}
export function library(
  state,
  { query = "", filter = "all", sort = "newest", trash = false } = {},
) {
  const q = trash ? "" : query.trim().toLocaleLowerCase();
  const entries = state.entries
    .filter(
      (e) =>
        !!e.deletedAt === trash &&
        (trash || filter !== "pinned" || e.review) &&
        [e.title, ...e.answers].join(" ").toLocaleLowerCase().includes(q),
    )
    .sort((a, b) => {
      const key = sort === "updated" ? "updatedAt" : "date";
      const order =
        (b[key] || "").localeCompare(a[key] || "") || b.id.localeCompare(a.id);
      return sort === "oldest" ? -order : order;
    });
  return `<h1>${trash ? "ถังขยะปัญหา" : "คลังปัญหา"}</h1>${
    trash
      ? '<p class="muted">กู้คืนปัญหาที่เคยลบได้ ข้อมูลหนังสืออยู่แยกกัน</p>' + (entries.length ? button("ล้างถังขยะทั้งหมด", "empty-trash", "", "danger") : "")
      : `${button("＋ บันทึกปัญหา", "new", "", "primary")}
  <div class="pf-filters"><label>ค้นหาปัญหา<input id="pf-search" type="search" value="${esc(query)}" placeholder="ค้นชื่อหรือคำตอบ…"></label>
  <label>สถานะ<select id="pf-filter"><option value="all" ${filter === "all" ? "selected" : ""}>ทั้งหมด</option><option value="pinned" ${filter === "pinned" ? "selected" : ""}>ศึกษาต่อ</option></select></label>
  <label>เรียงตาม<select id="pf-sort">${[
    ["newest", "วันที่ใหม่ก่อน"],
    ["oldest", "วันที่เก่าก่อน"],
    ["updated", "แก้ไขล่าสุด"],
  ]
    .map(
      ([id, label]) =>
        `<option value="${id}" ${sort === id ? "selected" : ""}>${label}</option>`,
    )
    .join("")}</select></label></div>`
  }
  <div id="pf-results">${entries.map((e) => `<article class="card"><small>${esc(e.date || "ยังไม่ระบุวันที่")}</small><h3>${esc(e.title)}</h3><p class="body">${esc(e.answers[0])}</p>${e.review ? '<span class="tag">ศึกษาต่อ</span>' : ""}<div class="row">${trash ? button("กู้คืนปัญหา", "restore", e.id) + button("ลบถาวร", "purge", e.id, "danger") : button("อ่าน", "read", e.id) + button("แก้ไข", "edit", e.id) + button(e.review ? "เลิกปักหมุด" : "ปักหมุดศึกษาต่อ", "pin", e.id) + button("ย้ายลงถังขยะ", "trash", e.id, "danger")}</div></article>`).join("") || '<div class="empty">ยังไม่มีรายการที่ตรงกับการค้นหา</div>'}</div>`;
}
export function editor(e, step) {
  const p = protocols[step];
  return `<div class="row between"><small>บันทึกปัญหา</small>${button("กลับไปหน้าค้นหาปัญหา", "leave")}</div>
    <form id="pf-form"><div class="pf-steps" aria-label="ขั้นตอน">${protocols.map((p, i) => `<span ${i === step ? 'aria-current="step"' : ""}>${i + 1}</span>`).join("")}</div>
    <h1>${p.name}</h1>
    ${step === 0 ? `<label for="pf-title">ชื่อปัญหา (เว้นไว้เพื่อใช้ข้อความที่สังเกต)</label><input id="pf-title" value="${esc(e.title)}"><label for="pf-date">วันที่พบ</label><input id="pf-date" type="date" value="${esc(e.date)}">` : ""}
    <label for="pf-answer">${p.question}</label><textarea id="pf-answer" placeholder="เขียนความคิดของคุณเอง…">${esc(e.answers[step])}</textarea><p class="notice">${p.hint}</p>
    ${step > 0 ? `<label class="pf-check"><input id="pf-unknown" type="checkbox" ${e.unknown[step] ? "checked" : ""}>ยังไม่ทราบ / ต้องตรวจสอบเพิ่มเติม</label>` : ""}
    ${step === 3 ? `<label class="pf-check"><input id="pf-pin" type="checkbox" ${e.review ? "checked" : ""}>ปักหมุดไว้ศึกษาต่อ</label>` : ""}
    <div class="pf-editor-footer"><p id="pf-draft-status" role="status">ร่างยังไม่บันทึก</p><div class="row">${step > 0 ? button("← ย้อนกลับ", "previous") : ""}${step < 3 ? button("ถัดไป →", "next", "", "primary") : '<button class="primary" type="submit">บันทึกปัญหา</button>'}${button("เก็บร่างและกลับ", "leave")}</div></div></form>`;
}
export function detail(e) {
  return `<div class="row">${button("กลับคลังปัญหา", "library")}${button("แก้ไข", "edit", e.id)}</div><h1>${esc(e.title)}</h1><p class="muted">${esc(e.date || "ยังไม่ระบุวันที่")}</p>${protocols.map((p, i) => `<article class="card"><h2>${p.name}</h2><p class="prose">${esc(e.answers[i] || "ยังไม่ได้ตอบ")}</p>${e.unknown[i] ? "<small>ยังไม่ทราบ / ต้องตรวจสอบเพิ่มเติม</small>" : ""}</article>`).join("")}`;
}
export function settings() {
  return `<h1>ข้อมูลค้นหาปัญหา</h1><div class="card"><h2>สำรองและกู้คืน</h2><p>ไฟล์นี้เก็บเฉพาะปัญหาและร่าง ไม่รวมข้อมูล Book to Action</p>${button("สำรองปัญหา JSON", "backup", "", "primary")}<label for="pf-restore">กู้คืนปัญหา JSON</label><input id="pf-restore" type="file" accept=".json,application/json"><p class="muted">กู้คืนแทนที่เฉพาะข้อมูลค้นหาปัญหา โดยสำรองข้อมูลปัจจุบันก่อน</p></div>
  <div class="card"><h2>นำเข้าจากแอปตัวอย่างเดิม</h2><p>เพิ่มคำตอบ ปักหมุด และร่างจาก Problem Finding MVP โดยไม่เขียนทับรายการที่มีอยู่</p><label for="pf-import">เลือก JSON จากแอปเดิม</label><input id="pf-import" type="file" accept=".json,application/json"></div>
  <div class="row"><a class="text-link" href="#problems/trash">ถังขยะปัญหา</a><button data-shell="update">อัปเดตแอป</button></div>`;
}
