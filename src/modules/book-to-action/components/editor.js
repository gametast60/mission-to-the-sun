import { uid, day } from "../domain/model.js";
export function createEditor(ctx) {
  const { $, dialog, rows, find, title, button, labels, esc, card } = ctx;
  const input = (key, label, v = "", type = "text") =>
    `<label for="f-${key}">${label}</label><input id="f-${key}" name="${key}" type="${type}" value="${esc(v)}">`;
  const area = (key, label, v = "") =>
    `<label for="f-${key}">${label}</label><textarea id="f-${key}" name="${key}">${esc(v)}</textarea>`;
  const select = (key, label, opts, v = "") =>
    `<label for="f-${key}">${label}</label><select id="f-${key}" name="${key}">${opts.map(([id, t]) => `<option value="${esc(id)}" ${id === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const choices = (k) => [
    ["", "ยังไม่ระบุ"],
    ...rows(k).map((r) => [r.id, r.title]),
  ];
  async function edit(k, id = "", preset = {}, resume = false) {
    if (ctx.current) await flushDraft();
    const existing = await ctx.store.getDraft();
    if (
      existing &&
      !resume &&
      !confirm("มีร่างค้างอยู่ ต้องการแทนที่ร่างด้วยรายการนี้หรือไม่?")
    )
      return;
    const r = { ...(find(k, id) || {}), ...preset };
    ctx.current = { kind: k, record: { ...r, id: id || r.id || uid() } };
    let f = input("title", "ชื่อ / ใจความสำคัญ", r.title);
    if (k === "inbox")
      f +=
        area("body", "วันนี้เจออะไรที่อยากเก็บไว้?", r.body) +
        input("tags", "แท็ก (คั่นด้วยจุลภาค)", r.tags);
    if (k === "sources")
      f +=
        select(
          "type",
          "ประเภท",
          [
            ["book", "หนังสือ"],
            ["article", "บทความ"],
            ["video", "วิดีโอ"],
            ["experience", "ประสบการณ์"],
          ],
          r.type || "book",
        ) +
        input("author", "ผู้เขียน / เจ้าของ", r.author) +
        input("url", "ลิงก์ต้นทาง", r.url, "url") +
        input("progress", "อ่านถึงหน้า", r.progress || 0, "number") +
        input("total", "จำนวนหน้า", r.total || 0, "number") +
        area("summary", "สรุป 3 ประโยค", r.summary);
    if (k === "journals")
      f +=
        select("sourceId", "แหล่งที่มา", choices("sources"), r.sourceId) +
        input("date", "วันที่", r.date || day(), "date") +
        input("pages", "บท / หน้า", r.pages) +
        select(
          "mode",
          "รูปแบบ",
          [
            ["quick", "จดเร็ว"],
            ["deep", "คิดต่อ"],
          ],
          r.mode || "quick",
        ) +
        area("body", "สิ่งที่ได้เรียนรู้", r.body) +
        `<details ${r.mode === "deep" ? "open" : ""}><summary>คิดให้ลึกขึ้น</summary>${area("understand", "ความเข้าใจของฉัน", r.understand)}${area("analyze", "เหตุผลและข้อจำกัด", r.analyze)}</details>` +
        area("apply", "อยากนำไปใช้อย่างไร?", r.apply) +
        area("summary", "สรุป 3 ประโยค", r.summary);
    if (k === "concepts")
      f +=
        area("body", "อธิบายด้วยภาษาของตัวเอง", r.body) +
        area("summary", "สรุป 3 ประโยค", r.summary) +
        input("tags", "แท็ก (คั่นด้วยจุลภาค)", r.tags) +
        select("journalId", "บันทึกต้นทาง", choices("journals"), r.journalId);
    if (k === "projects")
      f +=
        area("goal", "อยากทำอะไรให้สำเร็จ?", r.goal) +
        input("next", "ขั้นต่อไป", r.next) +
        select(
          "status",
          "สถานะ",
          [
            ["doing", "กำลังทำ"],
            ["planned", "วางแผน"],
            ["done", "เสร็จแล้ว"],
          ],
          r.status || "doing",
        ) +
        area("body", "ผลงาน / คู่มือที่รวบรวมได้", r.body);
    if (k === "actions")
      f +=
        select("conceptId", "แนวคิดต้นทาง", choices("concepts"), r.conceptId) +
        select("projectId", "โปรเจ็กต์", choices("projects"), r.projectId) +
        area("hypothesis", "คาดหวังว่าจะเกิดอะไร?", r.hypothesis) +
        area("plan", "แผนการทดลอง", r.plan) +
        input("due", "กำหนดวันที่", r.due, "date") +
        select(
          "status",
          "สถานะ",
          [
            ["planned", "วางแผน"],
            ["doing", "กำลังทดลอง"],
            ["done", "เสร็จแล้ว"],
          ],
          r.status || "planned",
        ) +
        select(
          "outcome",
          "ผลการทดลอง",
          [
            ["", "ยังไม่สรุป"],
            ["yes", "ได้ผล"],
            ["partial", "ได้ผลบางส่วน"],
            ["no", "ไม่ได้ผล"],
          ],
          r.outcome,
        ) +
        area("result", "ผลที่เกิดขึ้นจริง", r.result) +
        area("lesson", "บทเรียนและสิ่งที่จะปรับ", r.lesson);
    if (k === "cards")
      f +=
        select("conceptId", "แนวคิด", choices("concepts"), r.conceptId) +
        area("answer", "คำตอบที่ใช้ทบทวน", r.answer);
    if (k === "reflections")
      f +=
        input("date", "วันที่", r.date || day(), "date") +
        area("body", "เรียนรู้อะไร ทดลองอะไร และจะทำอะไรต่อ?", r.body);
    dialog.innerHTML = `<div class="sheet-head row between"><h3>${labels[k]}</h3><div class="row">${button("ค้นหาปัญหา", "goto", "problems/home")}${button("ปิด", "close")}</div></div><form id="form"><div class="sheet">${f}</div><div class="sheet-foot row between"><small id="save-status">ร่างยังไม่บันทึก</small><button class="primary" type="submit">เก็บ${k === "inbox" ? "ความคิด" : "บันทึก"}</button></div></form>`;
    if (!dialog.open) dialog.showModal();
    await flushDraft();
  }
  function captureDraft() {
    if (!ctx.current || !$("#form")) return null;
    return {
      ...ctx.current,
      record: {
        ...ctx.current.record,
        ...Object.fromEntries(new FormData($("#form"))),
      },
      savedAt: new Date().toISOString(),
    };
  }
  async function flushDraft() {
    clearTimeout(ctx.draftTimer);
    const d = captureDraft();
    if (!d) return;
    ctx.draftChain = ctx.draftChain
      .catch(() => {})
      .then(() => ctx.store.draft(d));
    try {
      await ctx.draftChain;
      if ($("#save-status")) $("#save-status").textContent = "บันทึกร่างแล้ว";
    } catch (e) {
      if ($("#save-status"))
        $("#save-status").textContent = "บันทึกไม่สำเร็จ — อย่าปิดหน้านี้";
      throw e;
    }
  }
  async function close() {
    await flushDraft();
    ctx.current = null;
    dialog.close();
  }
  async function detail(k, id) {
    await close();
    const r = find(k, id);
    let content = `<div class="eyebrow">${labels[k]}</div><h1>${esc(r.title)}</h1>`;
    for (const [key, label] of [
      ["summary", "สรุป"],
      ["body", "ความคิดของฉัน"],
      ["goal", "ผลลัพธ์ที่ต้องการ"],
      ["next", "ขั้นต่อไป"],
      ["understand", "ความเข้าใจ"],
      ["analyze", "เหตุผลและข้อจำกัด"],
      ["apply", "การนำไปใช้"],
      ["hypothesis", "สมมติฐาน"],
      ["plan", "แผนทดลอง"],
      ["result", "ผลลัพธ์"],
      ["lesson", "บทเรียน"],
      ["answer", "คำตอบ"],
    ])
      if (r[key])
        content += `<h3>${label}</h3><p class="prose ${key === "summary" ? "summary" : ""}">${esc(r[key])}</p>`;
    if (r.url && /^https?:\/\//i.test(r.url))
      content += `<p><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">เปิดแหล่งที่มา ↗</a></p>`;
    if (r.sourceId)
      content += button(
        "แหล่งที่มา: " + esc(title("sources", r.sourceId)),
        "detail",
        r.sourceId,
        "sources",
      );
    if (r.journalId)
      content += button(
        "บันทึกต้นทาง: " + esc(title("journals", r.journalId)),
        "detail",
        r.journalId,
        "journals",
      );
    content +=
      '<div class="row" style="margin:20px 0">' + button("แก้ไข", "edit", id, k);
    if (k === "sources") content += button("＋ บันทึกการอ่าน", "from-source", id);
    if (["inbox", "journals"].includes(k))
      content += button("สกัดเป็นแนวคิด", "extract", id, k);
    if (k === "concepts")
      content +=
        button("เชื่อมความรู้", "link", id) +
        button("นำไปใช้", "use", id) +
        button("เพิ่มเข้าทบทวน", "make-card", id);
    if (k === "projects")
      content +=
        button("＋ การทดลอง", "project-action", id) +
        button("＋ เลือกความรู้", "project-link", id);
    content += button("ย้ายลงถังขยะ", "delete", id, k, "danger") + "</div>";
    if (k === "concepts") {
      const links = rows("links").filter((l) => l.from === id || l.to === id);
      content +=
        '<h2>Knowledge Map</h2><div class="relation-map"><div class="node">' +
        esc(r.title) +
        "</div>" +
        links
          .map(
            (l) =>
              `<div class="node">↔ ${button(esc(title("concepts", l.from === id ? l.to : l.from)), "detail", l.from === id ? l.to : l.from, "concepts")}<small>${esc(l.type)} · ${esc(l.reason)}</small>${button("ยกเลิกลิงก์", "unlink", l.id)}</div>`,
          )
          .join("") +
        "</div>";
      content +=
        "<h2>นำไปใช้ใน</h2>" +
        rows("projects")
          .filter((p) => (p.conceptIds || []).includes(id))
          .map((p) => card("projects", p))
          .join("") +
        rows("actions")
          .filter((a) => a.conceptId === id)
          .map((a) => card("actions", a))
          .join("");
    }
    if (k === "projects") {
      content +=
        "<h2>ความรู้ที่ใช้</h2>" +
        rows("concepts")
          .filter((c) => (r.conceptIds || []).includes(c.id))
          .map((c) => card("concepts", c))
          .join("") +
        "<h2>การทดลอง</h2>" +
        rows("actions")
          .filter((a) => a.projectId === id)
          .map((a) => card("actions", a))
          .join("");
    }
    if (k === "sources")
      content +=
        "<h2>บันทึกจากแหล่งนี้</h2>" +
        rows("journals")
          .filter((j) => j.sourceId === id)
          .map((j) => card("journals", j))
          .join("");
    dialog.innerHTML = `<div class="sheet-head row between"><small>อ่านและต่อยอด</small>${button("ปิด", "close")}</div><div class="sheet">${content}</div>`;
    dialog.showModal();
  }
  function picker(heading, html) {
    ctx.current = null;
    dialog.innerHTML = `<div class="sheet-head row between"><h3>${heading}</h3>${button("ปิด", "close")}</div><div class="sheet">${html}</div>`;
    if (!dialog.open) dialog.showModal();
  }

  return {
    edit,
    captureDraft,
    flushDraft,
    close,
    detail,
    picker,
    choices,
    select,
    area,
  };
}
