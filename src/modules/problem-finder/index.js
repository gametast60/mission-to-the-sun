import { openRepository } from "./data/repository.js";
import { createProblemService } from "./services/problems.js";
import { newEntry } from "./domain/model.js";
import * as views from "./pages/views.js";
import { download, readJsonFile } from "../../platform/backup/file-io.js";
import { localDate, escapeHtml } from "../../shared/utils/text.js";
import { createProblemRecovery } from "./pages/recovery.js";

export async function createProblemModule({ root, notify }) {
  let repository;
  try {
    repository = await openRepository();
  } catch (error) {
    return createProblemRecovery({ root, notify }, error);
  }
  const service = createProblemService(repository);
  const main = root.querySelector("main"),
    nav = root.querySelector("nav");
  const $ = (s) => root.querySelector(s);
  let page = "home",
    current = null,
    step = 0,
    timer,
    pending = Promise.resolve(),
    dirty = false,
    editVersion = 0;
  let query = "",
    filter = "all",
    sort = "newest",
    pendingImport = null,
    pendingMode = null;
  let actionPending = null;
  function beginAction() {
    let release;
    actionPending = new Promise((resolve) => {
      release = resolve;
    });
    root.inert = true;
    return () => {
      root.inert = false;
      actionPending = null;
      release();
    };
  }
  function capture() {
    if (!current || !$("#pf-form")) return;
    current.answers[step] = $("#pf-answer").value;
    current.unknown[step] = $("#pf-unknown")?.checked || false;
    if (step === 0) {
      current.title = $("#pf-title").value;
      current.date = $("#pf-date").value;
    }
    if (step === 3) current.review = $("#pf-pin").checked;
  }
  async function flush() {
    clearTimeout(timer);
    capture();
    if (current && dirty) {
      const copy = structuredClone(current),
        version = editVersion;
      pending = pending.catch(() => {}).then(() => service.saveDraft(copy));
      try {
        await pending;
        dirty = editVersion !== version;
        if ($("#pf-draft-status") && !dirty)
          $("#pf-draft-status").textContent = "บันทึกร่างแล้ว";
      } catch (error) {
        dirty = true;
        if ($("#pf-draft-status"))
          $("#pf-draft-status").textContent = "บันทึกไม่สำเร็จ — อย่าปิดหน้านี้";
        throw error;
      }
    } else await pending;
    await service.flush();
    if (current && dirty) await flush();
  }
  function render() {
    nav.innerHTML = [
      ["home", "⌂", "เริ่มบันทึก"],
      ["library", "▤", "คลังปัญหา"],
      ["pinned", "☆", "ศึกษาต่อ"],
    ]
      .map(
        ([id, icon, label]) =>
          `<a href="#problems/${id}" class="${page === id ? "active" : ""}"><span>${icon}</span>${label}</a>`,
      )
      .join("");
    if (current) {
      main.innerHTML = views.editor(current, step);
      if (!dirty) $("#pf-draft-status").textContent = "บันทึกร่างแล้ว";
      return;
    }
    const state = service.read();
    main.innerHTML =
      page === "settings"
        ? views.settings()
        : ["library", "pinned", "trash"].includes(page)
          ? views.library(state, {
              query,
              filter: page === "pinned" ? "pinned" : filter,
              sort,
              trash: page === "trash",
            })
          : views.home(state);
  }
  async function edit(id, resume = false) {
    await flush();
    const state = service.read(),
      draft = state.drafts.find((r) => r.id === id);
    current = structuredClone(
      draft ||
        (resume ? null : state.entries.find((r) => r.id === id)) ||
        newEntry(),
    );
    step = 0;
    dirty = true;
    render();
    await flush();
  }
  async function leave() {
    await flush();
    current = null;
  }
  root.addEventListener("input", (e) => {
    if (e.target.id === "pf-search") {
      query = e.target.value;
      const html = views.library(service.read(), {
        query,
        filter: page === "pinned" ? "pinned" : filter,
        sort,
      });
      const temp = document.createElement("template");
      temp.innerHTML = html;
      $("#pf-results").replaceChildren(
        ...temp.content.querySelector("#pf-results").childNodes,
      );
      return;
    }
    if (e.target.closest("#pf-form")) {
      dirty = true;
      editVersion++;
      capture();
      $("#pf-draft-status").textContent = "กำลังบันทึก…";
      clearTimeout(timer);
      timer = setTimeout(() => flush().catch((e) => notify(e.message)), 450);
    }
  });
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-pf]");
    if (!b) return;
    e.preventDefault();
    b.disabled = true;
    if (actionPending) {
      b.disabled = false;
      return;
    }
    const finish = beginAction();
    const { pf: action, id } = b.dataset;
    try {
      if (action === "new") await edit();
      if (action === "edit" || action === "resume")
        await edit(id, action === "resume");
      if (action === "next" || action === "previous") {
        await flush();
        step += action === "next" ? 1 : -1;
        render();
      }
      if (action === "leave") {
        await leave();
        page = "home";
        render();
      }
      if (action === "library") {
        await leave();
        page = "library";
        render();
      }
      if (action === "read") {
        await leave();
        main.innerHTML = views.detail(
          service.read().entries.find((r) => r.id === id),
        );
      }
      if (action === "pin") {
        await service.pin(id);
        render();
      }
      if (action === "trash" && confirm("ย้ายปัญหานี้ลงถังขยะ? สามารถกู้คืนได้")) {
        await service.trash(id);
        render();
      }
      if (page === "trash" && (action === "purge" || action === "empty-trash")) {
        const all = action === "empty-trash";
        const items = service.read().entries.filter(r => r.deletedAt && (all || r.id === id));
        if (!items.length) return;
        const target = all ? "ทุกปัญหาในถังขยะ (" + items.length + " รายการ)" : "“" + items[0].title + "”";
        if (!confirm("ลบ " + target + " ถาวร? กู้คืนจากถังขยะไม่ได้ ข้อมูลหนังสือจะไม่เปลี่ยน")) return;
        await service.purge(new Set(items.map(r => r.id)));
        render();
        notify("ลบถาวรแล้ว " + items.length + " รายการ");
      }
      if (action === "restore") {
        await service.restore(id);
        render();
        notify("กู้คืนปัญหาแล้ว");
      }
      if (action === "discard" && confirm("ทิ้งร่างนี้? รายการที่เคยบันทึกแล้วจะยังอยู่")) {
        await service.discardDraft(id);
        render();
      }
      if (action === "backup") {
        await flush();
        download(`problem-finder-${localDate()}.json`, service.backup());
        notify("ส่งไฟล์สำรองปัญหาให้ดาวน์โหลดแล้ว");
      }
      if (action === "cancel-import") {
        pendingImport = null;
        pendingMode = null;
        render();
      }
      if (action === "confirm-import" && pendingImport) {
        await flush();
        download(
          `problem-finder-before-restore-${localDate()}.json`,
          service.backup(),
        );
        if (pendingMode === "restore") await service.replace(pendingImport);
        else await service.import(pendingImport);
        pendingImport = null;
        pendingMode = null;
        render();
        notify("บันทึกข้อมูลค้นหาปัญหาแล้ว");
      }
    } catch (error) {
      notify(error.message);
    } finally {
      b.disabled = false;
      finish();
      if (
        current &&
        ["new", "edit", "resume", "next", "previous"].includes(action)
      )
        $("#pf-answer")?.focus();
    }
  });
  root.addEventListener("submit", async (e) => {
    if (e.target.id !== "pf-form") return;
    e.preventDefault();
    if (actionPending) return;
    const finish = beginAction();
    const b = e.submitter;
    b.disabled = true;
    try {
      await flush();
      await service.save(current);
      current = null;
      dirty = false;
      page = "library";
      render();
      notify("บันทึกปัญหาแล้ว");
    } catch (error) {
      notify(error.message);
    } finally {
      b.disabled = false;
      finish();
    }
  });
  root.addEventListener("change", async (e) => {
    if (actionPending) return;
    let finish = () => {};
    try {
      if (e.target.id === "pf-filter") {
        filter = e.target.value;
        render();
      }
      if (e.target.id === "pf-sort") {
        sort = e.target.value;
        render();
      }
      if (["pf-import", "pf-restore"].includes(e.target.id)) {
        const file = e.target.files?.[0];
        if (!file) return;
        finish = beginAction();
        const text = await readJsonFile(file);
        e.target.value = "";
        await leave();
        pendingMode = e.target.id === "pf-restore" ? "restore" : "import";
        const preview =
          pendingMode === "restore" ? null : service.prepareImport(text);
        pendingImport = preview?.data || service.prepareRestore(text);
        main.innerHTML = `<h1>ตรวจข้อมูลก่อน${pendingMode === "restore" ? "กู้คืน" : "นำเข้า"}</h1><p>${escapeHtml(file.name)}</p><p>${pendingMode === "restore" ? `แทนที่เฉพาะค้นหาปัญหา: ${pendingImport.entries.length} รายการ และ ${pendingImport.drafts.length} ร่าง` : `เพิ่ม ${preview.added} รายการ / ข้ามรายการซ้ำ ${preview.skipped} รายการ`}</p><p>ข้อมูล Book to Action จะไม่เปลี่ยนแปลง ระบบจะส่งออกสำรองปัญหาปัจจุบันก่อนดำเนินการ</p><div class="row">${views.button("ยืนยัน", "confirm-import", "", "primary")}${views.button("ยกเลิก", "cancel-import")}</div>`;
      }
    } catch (error) {
      notify(error.message);
    } finally {
      finish();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush().catch((e) => notify(e.message));
  });
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  return {
    mount(route = "home") {
      page = route;
      render();
    },
    async beforeLeave() {
      await actionPending;
      await leave();
    },
    async flush() {
      await actionPending;
      await flush();
    },
    hasUnsaved: () => dirty,
  };
}
