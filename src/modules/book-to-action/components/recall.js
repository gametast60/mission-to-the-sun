import { readingPosition } from "../domain/model.js";
export function createRecall({
  dialog,
  find,
  change,
  button,
  esc,
  uid,
  returnToBook,
}) {
  let origin, view, offset;
  function highlight(id) {
    const h = id && find("journals", id);
    return h?.entryType === "highlight" && h.sourceId === sourceId ? h : null;
  }
  function original(q) {
    const h = highlight(q.highlightId);
    if (!h) return q.highlightId ? "ไม่พบต้นฉบับในเล่มนี้" : "ไม่มีไฮไลต์อ้างอิง";
    if (h.deletedAt) return "ไฮไลต์อยู่ในถังขยะ กู้คืนได้จากตั้งค่า";
    return `<details><summary>ดูข้อความต้นฉบับ</summary><small>${esc(readingPosition(h))}</small>
    <p class="prose reading-quote">${esc(h.body)}</p></details>`;
  }
  let sourceId,
    chapter = "",
    queue = [],
    index = 0,
    shuffled = false,
    saving = false;
  const get = (id) => dialog.querySelector("#recall-" + id);
  const source = () => find("sources", sourceId);
  const questions = () => source().recallQuestions || [];
  const selected = () =>
    questions().filter((q) => !chapter || q.chapter === chapter);
  const groups = (items) => [...new Set(items.map((q) => q.chapter))];
  const btn = (text, action, id = "", style = "") =>
    button(text, "recall-" + action, id, "", style);
  const back = () => button("‹ กลับหน้าหนังสือ", "detail", sourceId, "sources");
  function summary(book) {
    const items = book.recallQuestions || [];
    return `<section class="recall-box"><div class="row between"><strong>ฝึกดึงความรู้</strong>
      <small>${items.length} โจทย์ · ${groups(items).length} หัวข้อ</small></div>
      ${
        items.length
          ? `<div class="reading-actions">${btn("＋ ตั้งโจทย์", "add", book.id)}${btn("เริ่มฝึก", "start", book.id, "primary")}</div>
      ${btn("ดูโจทย์ทั้งหมด →", "open", book.id)}`
          : btn("＋ ตั้งโจทย์แรก", "add", book.id, "primary")
      }</section>`;
  }
  // The answer exists only in the live textarea, outside the autosaved editor form.
  function clear() {
    const answer = get("answer");
    if (answer) answer.value = "";
  }
  window.addEventListener("pagehide", clear);
  function screen(nav, body) {
    clear();
    dialog.innerHTML = `<div class="sheet-head row between">${nav}${button("ปิด", "close")}</div>
      <div class="sheet recall"><small>${esc(source().title)}</small>${body}</div>`;
    dialog.scrollTop = 0;
    dialog.querySelector("button").focus({ preventScroll: true });
  }
  function library(added = "") {
    if (!selected().length) chapter = "";
    const items = selected();
    screen(
      back(),
      `<h2>แบบฝึกหัดของฉัน</h2>
      ${added ? '<div class="notice" role="status">บันทึกโจทย์แล้ว ' + btn("＋ ตั้งอีกข้อจากไฮไลต์นี้", "more", added) + "</div>" : ""}
      ${
        items.length
          ? `<select id="recall-filter" aria-label="เลือกบท"><option value="">ทุกบท</option>
      ${groups(questions())
        .map(
          (c) =>
            `<option value="${esc(c)}" ${chapter === c ? "selected" : ""}>${esc(c)}</option>`,
        )
        .join("")}</select>
      <div class="reading-actions">${btn("เริ่มฝึก · " + items.length + " ข้อ", "practice", "", "primary")}${btn("⇄ สุ่มลำดับ", "shuffle")}</div>`
          : ""
      }
      <div class="row between"><strong>โจทย์ของฉัน</strong>${btn("＋ ตั้งโจทย์", "new")}</div>
      ${items.length ? "<small>แตะคำถามเพื่อฝึกเฉพาะข้อนั้น</small>" : ""}
      ${groups(items)
        .map(
          (c) =>
            `<h3>${esc(c)}</h3>` +
            items
              .filter((q) => q.chapter === c)
              .map(
                (q) => `
        <div class="recall-item">${btn(esc(q.prompt) + (q.page ? "<br><small>หน้า " + esc(q.page) + "</small>" : ""), "one", q.id)}
        ${btn("แก้ไข", "edit", q.id)}</div>`,
              )
              .join(""),
        )
        .join("")}`,
    );
    if (get("filter"))
      get("filter").onchange = (e) => {
        chapter = e.target.value;
        library();
        get("filter").focus();
      };
  }
  function edit(q, from = "") {
    origin = from;
    const h = highlight(from || q?.highlightId);
    if (from && (!h || h.deletedAt)) throw Error("ไม่พบไฮไลต์นี้");
    const initial =
      q?.chapter ??
      (h?.chapter || chapter || questions().at(-1)?.chapter || "");
    const cancel = from ? "cancel" : "list";
    screen(
      btn(from ? "‹ กลับไปยังไฮไลต์" : "‹ คลังโจทย์", cancel),
      `<h2>${q ? "แก้ไขโจทย์" : from ? "ตั้งโจทย์จากไฮไลต์" : "ตั้งโจทย์ใหม่"}</h2>
      ${h && !h.deletedAt ? '<p class="prose reading-quote">' + esc(h.body) + "</p>" : ""}
      <label for="recall-chapter">บทหรือหัวข้อ</label>
      <input id="recall-chapter" list="recall-topics" placeholder="ทั่วไป" value="${esc(initial)}">
      <datalist id="recall-topics">${groups(questions())
        .map((c) => `<option value="${esc(c)}"></option>`)
        .join("")}</datalist>
      <label for="recall-page">เลขหน้า (ถ้ามี)</label><input id="recall-page" value="${esc(q?.page ?? h?.pageNumber ?? "")}">
      <label for="recall-prompt">คำถามของฉัน</label><textarea id="recall-prompt" placeholder="กฎของตลาดคืออะไร?">${esc(q?.prompt || "")}</textarea>
      <div class="reading-actions">${btn("ยกเลิก", cancel)}${btn("บันทึกโจทย์", "save", q?.id, "primary")}</div>
      ${q ? btn("ลบโจทย์", "remove", q.id, "danger") : ""}`,
    );
    get("prompt").focus();
  }
  async function update(id, remove) {
    if (remove && !confirm("ลบโจทย์นี้ถาวร?")) return;
    const item = {
      id: id || uid(),
      chapter: get("chapter").value.trim() || "ทั่วไป",
      page: get("page").value.trim(),
      prompt: get("prompt").value.trim(),
    };
    if (!remove && !item.prompt) {
      get("prompt").focus();
      throw Error("กรุณาพิมพ์คำถาม");
    }
    const bookId = sourceId;
    const added = origin;
    if (added) item.highlightId = added;
    const editor = get("prompt");
    saving = true;
    try {
      await change((state) => {
        const book = state.sources.find((b) => b.id === bookId && !b.deletedAt);
        const items = (book.recallQuestions ??= []);
        const i = items.findIndex((q) => q.id === id);
        if (id && i < 0) throw Error("ไม่พบโจทย์นี้");
        if (remove) items.splice(i, 1);
        else if (id) Object.assign(items[i], item);
        else items.push(item);
      });
      if (dialog.open && get("prompt") === editor) {
        if (chapter && !remove) chapter = item.chapter;
        library(added);
      }
    } finally {
      saving = false;
    }
  }
  function begin(items, random = false) {
    queue = [...items];
    index = 0;
    shuffled = random;
    if (random)
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    practice();
  }
  function practice() {
    const q = queue[index];
    if (!q) {
      screen(
        back(),
        `<div class="recall-box"><h2>ฝึกครบ ${queue.length} ข้อแล้ว</h2>
        <small>ล้างคำตอบทุกข้อแล้ว</small>
        ${queue.some((q) => q.highlightId) ? btn("ตรวจต้นฉบับ", "review", "", "primary") : ""}
        ${btn("ฝึกอีกครั้ง", "again")}${btn("กลับไปดูโจทย์", "list")}</div>`,
      );
      return;
    }
    screen(
      btn("‹ ออกจากการฝึก", "list") +
        `<small>${index + 1} / ${queue.length}</small>`,
      `<progress aria-label="ความคืบหน้า" value="${index + 1}" max="${queue.length}"></progress>
      <small>${esc(q.chapter)}${q.page ? " · หน้า " + esc(q.page) : ""}</small>
      <h2 class="prose">${esc(q.prompt)}</h2>
      <textarea id="recall-answer" aria-label="คำตอบ" autocomplete="off" spellcheck="false" placeholder="ลองพิมพ์จากความจำ…"></textarea>
      <small>คำตอบจะหายเมื่อเปลี่ยนข้อหรือออกจากการฝึก</small>
      <div class="reading-actions">${btn("ล้างคำตอบ", "clear")}${btn(index + 1 === queue.length ? "จบการฝึก" : "ข้อถัดไป →", "next", "", "primary")}</div>`,
    );
  }
  async function handle(action, id, kind) {
    if (saving) return;
    switch (action) {
      case "recall-highlight":
        sourceId = find("journals", id)?.sourceId;
        chapter = "";
        view = kind;
        offset = dialog.scrollTop;
        return edit(null, id);
      case "recall-more":
        return edit(null, id);
      case "recall-cancel":
        await returnToBook(sourceId, view);
        dialog.scrollTop = offset;
        return;
      case "recall-review":
        if (index !== queue.length) return;
        return screen(
          back(),
          `<h2>ตรวจต้นฉบับ</h2><p>ลองเทียบกับคำตอบที่คุณจำได้</p>
          ${queue.map((q, i) => `<article class="recall-box"><strong class="prose">${i + 1}. ${esc(q.prompt)}</strong>${original(q)}</article>`).join("")}
          <div class="reading-actions">${btn("ฝึกอีกครั้ง", "again", "", "primary")}${btn("กลับไปดูโจทย์", "list")}</div>`,
        );
      case "recall-add":
      case "recall-open":
      case "recall-start":
        sourceId = id;
        chapter = "";
        if (action === "recall-add") return edit();
        if (action === "recall-open") return library();
        return begin(selected());
      case "recall-list":
        return library();
      case "recall-new":
        return edit();
      case "recall-edit":
        return edit(questions().find((q) => q.id === id));
      case "recall-save":
      case "recall-remove":
        return update(id, action === "recall-remove");
      case "recall-one":
        return begin(questions().filter((q) => q.id === id));
      case "recall-practice":
      case "recall-shuffle":
        return begin(selected(), action === "recall-shuffle");
      case "recall-next":
        index++;
        return practice();
      case "recall-again":
        return begin(queue, shuffled);
      case "recall-clear":
        clear();
        get("answer").focus();
    }
  }
  return { summary, handle, clear };
}
