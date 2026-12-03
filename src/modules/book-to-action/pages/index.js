import { kinds, day } from "../domain/model.js";
export function createPages(ctx) {
  function empty(
    t = "พื้นที่นี้ยังว่าง",
    desc = "เก็บความคิดแรก แล้วค่อย ๆ เชื่อมให้เป็นความรู้ของคุณ",
  ) {
    return `<div class="empty"><strong>${t}</strong>${desc}</div>`;
  }
  function card(k, r) {
    const { labels, esc, button } = ctx;
    return `<article class="card"><div class="eyebrow">${labels[k] || k}${r.status ? " · " + esc({ planned: "วางแผน", doing: "กำลังทำ", done: "เสร็จแล้ว", reading: "กำลังอ่าน" }[r.status] || r.status) : ""}</div><h3>${esc(r.title)}</h3><p class="body">${esc(r.summary || r.body || r.goal || r.plan || r.author || "")}</p>${
      r.tags
        ? String(r.tags)
            .split(",")
            .filter(Boolean)
            .map((t) => `<span class="tag">${esc(t.trim())}</span>`)
            .join("")
        : ""
    }<footer>${button("เปิดอ่าน →", "detail", r.id, k)}${button("แก้ไข", "edit", r.id, k)}</footer></article>`;
  }
  function today() {
    const { rows, find, button } = ctx;
    const pending = rows("cards").filter(
      (c) => c.due <= day() && !find("concepts", c.conceptId)?.deletedAt,
    );
    return `<div class="eyebrow">YOUR PERSONAL KNOWLEDGE SPACE · ${day()}</div><h1>ให้ความคิดดี ๆ<br>มีที่ไปต่อ<span style="color:var(--gold)">.</span></h1><p class="muted">เก็บสิ่งที่เรียนรู้ เชื่อมสิ่งที่เข้าใจ แล้วนำไปใช้จริง</p><div class="hero"><div class="eyebrow">A SMALL THOUGHT, A NEW POSSIBILITY</div><h2 style="margin-top:8px">วันนี้มีอะไรอยากเก็บไว้?</h2><p>ไม่ต้องเรียบเรียงให้สมบูรณ์ เริ่มจากหนึ่งความคิดก็พอ</p>${button("＋ จดความคิด", "new", "", "inbox", "primary")} ${button("เขียนร่างต่อ", "resume")}</div><div class="row">${button("กล่องรับความคิด · " + rows("inbox").length, "goto", "inbox")}${button("ทบทวนวันนี้ · " + pending.length, "goto", "review")}</div><h2>กำลังต่อยอด</h2><div class="grid">${
      rows("projects")
        .filter((p) => p.status !== "done")
        .slice(0, 3)
        .map((p) => card("projects", p))
        .join("") ||
      empty("เริ่มจากสิ่งที่อยากทำให้สำเร็จ", "สร้างโปรเจ็กต์ แล้วเลือกความรู้ที่ช่วยให้งานเดินหน้า")
    }</div>${button("＋ สร้างโปรเจ็กต์", "new", "", "projects")}<h2>ความคิดล่าสุด</h2><div class="grid">${
      rows("concepts")
        .slice(-4)
        .reverse()
        .map((r) => card("concepts", r))
        .join("") || empty()
    }</div><h2>หนังสือและแหล่งความรู้</h2><div class="grid">${
      rows("sources")
        .slice(-3)
        .map((r) => card("sources", r))
        .join("") ||
      empty("เพิ่มหนังสือที่กำลังอ่าน", "หรือเก็บบทความ วิดีโอ และประสบการณ์ที่อยากนำมาต่อยอด")
    }</div>${button("＋ เพิ่มแหล่งความรู้", "new", "", "sources")}`;
  }
  function library() {
    const { esc, query, button, labels, filter } = ctx;
    return `<div class="eyebrow">YOUR GROWING LIBRARY</div><h1>คลังความรู้</h1><input id="search" aria-label="ค้นหาความรู้" placeholder="ค้นชื่อ เนื้อหา แท็ก หรือแหล่งที่มา…" value="${esc(query)}"><div class="tabs">${["concepts", "sources", "journals", "actions", "reflections"].map((k) => button(labels[k], "filter", k, "", filter === k ? "active" : "")).join("")}</div>${button("＋ เพิ่ม" + labels[filter], "new", "", filter, "primary")}<div id="results" style="margin-top:20px">${results()}</div>`;
  }
  function results() {
    const { query, rows, filter, title } = ctx;
    const q = query.toLowerCase();
    return (
      rows(filter)
        .filter((r) =>
          (
            JSON.stringify(r) +
            " " +
            title("sources", r.sourceId) +
            " " +
            title("journals", r.journalId)
          )
            .toLowerCase()
            .includes(q),
        )
        .reverse()
        .map((r) => card(filter, r))
        .join("") || empty("ยังไม่พบรายการ", "ลองค้นคำอื่น หรือเพิ่มความรู้ใหม่")
    );
  }
  function projects() {
    const { button, rows } = ctx;
    return `<div class="eyebrow">KNOWLEDGE INTO SOMETHING REAL</div><h1>สิ่งที่อยากทำให้สำเร็จ</h1><p class="muted">ให้ความรู้ที่สะสมช่วยพาโปรเจ็กต์ไปข้างหน้า</p>${button("＋ สร้างโปรเจ็กต์", "new", "", "projects", "primary")}<h2>โปรเจ็กต์ของฉัน</h2><div class="grid">${
      rows("projects")
        .map((r) => card("projects", r))
        .join("") || empty()
    }</div>`;
  }
  function inbox() {
    const { button, rows } = ctx;
    return `<h1>กล่องรับความคิด</h1><p class="muted">เก็บไว้ก่อน แล้วเลือกสิ่งที่อยากคิดต่อ</p>${button("＋ จดความคิด", "new", "", "inbox", "primary")}<div style="margin-top:20px">${
      rows("inbox")
        .map((r) => card("inbox", r))
        .join("") || empty("กล่องรับความคิดว่างแล้ว")
    }</div>`;
  }
  function review() {
    const { rows, find, s, button, revealed, title, esc } = ctx;
    const due = rows("cards").filter(
      (c) => c.due <= day() && !find("concepts", c.conceptId)?.deletedAt,
    );
    const c = due.find((c) => c.id === ctx.reviewId) || due[0];
    ctx.reviewId = c?.id;
    return `<div class="eyebrow">REVISIT & REFLECT</div><h1>กลับมาคิดต่อ</h1><p class="muted">ทวนเฉพาะสิ่งที่อยากจำ · ถึงกำหนด ${due.length} แนวคิด</p>${c ? `<div class="hero"><span class="tag">${esc(title("concepts", c.conceptId))}</span><h2>${esc(c.title)}</h2><p>ลองตอบด้วยความเข้าใจของตัวเองก่อนเปิดคำตอบ</p>${revealed ? `<div class="card prose">${esc(c.answer)}</div><div class="row">${button("จำไม่ได้", "rate", "0")}${button("บางส่วน", "rate", "1")}${button("จำได้ดี", "rate", "2", "", "primary")}</div>` : button("เปิดคำตอบ", "reveal", "", "", "primary")}</div>` : empty("วันนี้ทบทวนครบแล้ว", "เลือกแนวคิดในคลัง แล้วกดเพิ่มเข้าทบทวนได้เสมอ")}<h2>บทเรียนประจำสัปดาห์</h2><p>ได้ทดลองอะไร เกิดผลอย่างไร และอยากปรับอะไรต่อ?</p>${button("＋ เขียนบทเรียน", "new", "", "reflections")}<h2>ประวัติการทบทวน</h2><p class="muted">บันทึกแล้ว ${s.events.length} ครั้ง · รอบทบทวน 1 / 3 / 7 / 14 / 30 วัน</p>${s.events
      .slice(-10)
      .reverse()
      .map(
        (e) =>
          `<p>${esc(e.date)} · ${esc(title("cards", e.cardId))} · ${["จำไม่ได้", "บางส่วน", "จำได้ดี"][e.score]}</p>`,
      )
      .join("")}`;
  }
  function settings() {
    const { s, esc, updater, button } = ctx;
    return `<h1>ดูแลพื้นที่ความคิด</h1><div class="card"><h3>หน้าตาและการอ่าน</h3><label for="theme">ธีม</label><select id="theme"><option value="light" ${s.settings.theme === "light" ? "selected" : ""}>กระดาษอุ่น</option><option value="dark" ${s.settings.theme === "dark" ? "selected" : ""}>กลางคืน</option></select><label for="size">ขนาดตัวอักษร</label><select id="size"><option value="normal">ปกติ</option><option value="large" ${s.settings.size === "large" ? "selected" : ""}>ใหญ่</option></select></div><div class="card"><h3>ข้อมูลอยู่ในเครื่องนี้</h3><p>สำรองเฉพาะ Book to Action พร้อมร่าง ไม่รวมข้อมูลค้นหาปัญหา ข้อมูลยังไม่ซิงก์ข้ามเครื่อง</p><p class="muted">สำรองล่าสุด: ${esc(s.settings.backupAt || "ยังไม่มี")}</p><div class="row">${button("สำรอง JSON", "backup", "", "", "primary")}${button("ส่งออก Markdown", "markdown")}${button("ข้อมูลดิบ + ร่าง", "raw")}</div><label for="import">กู้คืน JSON (รองรับ MVP เดิม)</label><input id="import" type="file" accept=".json,application/json"></div><div class="card"><h3>แอปและออฟไลน์</h3><p id="update-status" role="status">${esc(updater?.status || "กำลังตรวจสถานะ…")}</p>${button("ตรวจสอบ / ติดตั้งอัปเดต", "update")}<p class="muted">เวอร์ชันแอป 2.1 · ฐานข้อมูลรุ่น 2</p></div>${button("เปิดถังขยะ", "goto", "trash")}`;
  }
  function trash() {
    const { s, labels, esc, button } = ctx;
    return `<h1>ถังขยะ</h1><p class="muted">รายการที่ลบยังเก็บไว้และกู้คืนได้ การเชื่อมโยงเดิมยังอยู่</p>${
      kinds
        .filter((k) => labels[k])
        .flatMap((k) =>
          s[k]
            .filter((r) => r.deletedAt)
            .map(
              (r) =>
                `<div class="card"><h3>${esc(r.title)}</h3><p>${labels[k]}</p>${button("กู้คืน", "restore", r.id, k)}</div>`,
            ),
        )
        .join("") || empty("ไม่มีรายการในถังขยะ")
    }`;
  }
  return {
    empty,
    card,
    today,
    library,
    results,
    projects,
    inbox,
    review,
    settings,
    trash,
  };
}
