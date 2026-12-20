import { createEditor } from "./components/editor.js";
import { createRecall } from "./components/recall.js";
import { applyAppearance } from "../../shared/ui/appearance.js";
import { download } from "../../platform/backup/file-io.js";
import { escapeHtml as esc } from "../../shared/utils/text.js";
import {
  kinds,
  uid,
  day,
  parseBackup,
  markdown,
  rate,
  prepareReadingEntry,
  trashItems,
  purgeTrash,
} from "./domain/model.js";
import { openStore } from "./data/storage.js";
import { rawRecovery, recover } from "./services/recovery.js";
import { createPages } from "./pages/index.js";
export async function createBookModule({ root, updates, notify }) {
  const $ = (s) => root.querySelector(s),
    main = $("#main"),
    dialog = $("#editor");
  const labels = {
    sources: "แหล่งความรู้",
    journals: "บันทึกการอ่าน",
    concepts: "แนวคิด",
    projects: "โปรเจ็กต์",
    actions: "การทดลอง",
    cards: "การ์ดทบทวน",
    reflections: "บทเรียนประจำสัปดาห์",
    inbox: "ความคิด",
  };
  let store,
    s,
    page = "today",
    filter = "concepts",
    query = "",
    current = null,
    draftTimer,
    draftChain = Promise.resolve(),
    reviewId = null,
    revealed = false,
    updater = updates,
    stale = false;
  const rows = (k) => s[k].filter((r) => !r.deletedAt),
    find = (k, id) => s[k].find((r) => r.id === id),
    title = (k, id) => find(k, id)?.title || "ไม่ระบุ",
    button = (t, a, id = "", kind = "", cls = "") =>
      `<button class="${cls}" data-action="${a}" data-id="${esc(id)}" data-kind="${kind}">${t}</button>`;
  const toast = notify;

  async function change(fn) {
    if (stale) throw Error("อีกแท็บเปลี่ยนข้อมูลแล้ว กรุณาเก็บร่างและโหลดใหม่");
    s = await store.change(fn);
    theme();
  }
  function theme() {
    applyAppearance(s.settings);
  }

  const {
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
  } = createPages({
    get s() {
      return s;
    },
    rows,
    find,
    title,
    button,
    labels,
    esc,
    get query() {
      return query;
    },
    get filter() {
      return filter;
    },
    get updater() {
      return updater;
    },
    get revealed() {
      return revealed;
    },
    get reviewId() {
      return reviewId;
    },
    set reviewId(v) {
      reviewId = v;
    },
  });
  function render() {
    $("#nav").innerHTML = [
      ["today", "⌂", "วันนี้"],
      ["library", "▤", "คลัง"],
      ["capture", "＋", "จด"],
      ["projects", "◎", "โปรเจ็กต์"],
      ["review", "↻", "ทบทวน"],
    ]
      .map(([p, i, t]) =>
        p === "capture"
          ? button("＋", "new", "", "inbox", "capture")
          : `<a class="${page === p ? "active" : ""}" href="#${p}"><span>${i}</span>${t}</a>`,
      )
      .join("");
    const screens = {
      today,
      library,
      projects,
      review,
      settings,
      inbox,
      trash,
    };
    main.innerHTML =
      (stale
        ? '<p class="notice">ข้อมูลเปลี่ยนจากอีกแท็บ เก็บร่างแล้วโหลดใหม่ก่อนแก้ไขต่อ</p>'
        : "") + (screens[page] || today)();
  }

  const recall = createRecall({ dialog, find, change, button, esc, uid,
    returnToBook: (id, view) => detail("sources", id, view),
  });
  const {
    edit,
    captureDraft,
    flushDraft,
    close,
    detail,
    picker,
    choices,
    select,
    area,
  } = createEditor({
    recall,
    $,
    dialog,
    rows,
    find,
    title,
    button,
    labels,
    esc,
    card,
    get current() {
      return current;
    },
    set current(v) {
      current = v;
    },
    get draftTimer() {
      return draftTimer;
    },
    set draftTimer(v) {
      draftTimer = v;
    },
    get draftChain() {
      return draftChain;
    },
    set draftChain(v) {
      draftChain = v;
    },
    get store() {
      return store;
    },
  });
  root.addEventListener("input", (e) => {
    if (e.target.id === "search") {
      query = e.target.value;
      $("#results").innerHTML = results();
    }
    if (e.target.closest("#form")) {
      if ($("#save-status")) $("#save-status").textContent = "กำลังบันทึก…";
      clearTimeout(draftTimer);
      draftTimer = setTimeout(
        () => flushDraft().catch((e) => toast(e.message)),
        450,
      );
    }
  });
  root.addEventListener("submit", async (e) => {
    if (e.target.id !== "form") return;
    e.preventDefault();
    const submit = e.submitter;
    submit.disabled = true;
    try {
      await flushDraft();
      const d = captureDraft(),
        r = d.record,
        k = d.kind;
      if (k === "journals") prepareReadingEntry(r, find("sources", r.sourceId));
      if (!r.title?.trim()) {
        if (k === "inbox" && r.body?.trim())
          r.title = r.body.trim().slice(0, 60);
        else throw Error("กรุณาระบุชื่อ");
      }
      if (k === "sources") {
        const normalTitle = (text) => String(text || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
        const existing = find("sources", r.id);
        if (r.type === "book" && (!existing || existing.type !== "book" || normalTitle(existing.title) !== normalTitle(r.title)) && rows("sources").some((source) =>
          source.id !== r.id && source.type === "book" &&
          normalTitle(source.title) === normalTitle(r.title) &&
          (!normalTitle(source.author) || !normalTitle(r.author) ||
            normalTitle(source.author) === normalTitle(r.author))
        )) throw Error("มีหนังสือเล่มนี้อยู่แล้ว เปิดจากชั้นหนังสือเพื่อจดต่อได้เลย");
        r.total = Number(r.total);
        r.progress = Number(r.progress);
        if (
          !Number.isInteger(r.total) ||
          !Number.isInteger(r.progress) ||
          r.total < 0 ||
          r.progress < 0 ||
          (r.total && r.progress > r.total)
        )
          throw Error("ตรวจสอบจำนวนหน้า");
      }
      if (k === "actions" && r.status === "done" && !r.result?.trim())
        throw Error("บันทึกผลก่อนปิดการทดลอง");
      if (k === "cards") {
        if (!r.conceptId || !r.answer.trim())
          throw Error("เลือกแนวคิดและกรอกคำตอบ");
        r.stage = r.stage ?? 0;
        r.due = r.due || day(1);
      }
      r.updatedAt = new Date().toISOString();
      r.createdAt = r.createdAt || r.updatedAt;
      await change((x) => {
        // A resumed book draft may predate the latest question edits.
        if (k === "sources") {
          const questions = x.sources.find((item) => item.id === r.id)?.recallQuestions;
          if (questions) r.recallQuestions = questions;
        }
        x[k] = x[k].filter((o) => o.id !== r.id).concat(r);
        if (r.convertedFrom) {
          const item = x.inbox.find((i) => i.id === r.convertedFrom);
          if (item) item.deletedAt = r.updatedAt;
        }
      });
      await store.draft(null);
      current = null;
      dialog.close();
      render();
      if (k === "journals" && r.sourceId && !find("sources", r.sourceId)?.deletedAt && find("sources", r.sourceId))
        await detail("sources", r.sourceId);
      if (k === "sources")
        await detail("sources", r.id);
      toast("บันทึกแล้ว");
    } catch (e) {
      toast(e.message);
    } finally {
      submit.disabled = false;
    }
  });
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-action]");
    if (!b) return;
    const { action: a, id, kind: k } = b.dataset;
    b.disabled = true;
    try {
      if (a.startsWith("recall-")) return await recall.handle(a, id, k);
      if (a === "goto") {
        await close();
        location.hash = id;
      }
      if (a === "new") await edit(k);
      if (a === "edit") await edit(k, id);
      if (a === "detail") await detail(k, id);
      if (a === "close") await close();
      if (a === "filter") {
        filter = id;
        render();
      }
      if (a === "resume") {
        const d = await store.getDraft();
        if (d) await edit(d.kind, d.record.id, d.record, true);
        else toast("ไม่มีร่างค้างอยู่");
      }
      if (a === "from-source") await edit("journals", "", { sourceId: id });
      if (a === "from-highlight" || a === "from-bookmark")
        await edit("journals", "", { sourceId: id, entryType: a === "from-highlight" ? "highlight" : "bookmark" });
      if (a === "edit-reading") await edit("journals", id);
      if (a === "source-filter") await detail("sources", id, k);
      if (a === "add-book") await edit("sources", "", { type: "book" });
      if (a === "add-other-source") await edit("sources", "", { type: "article" });
      if (a === "open-sources") {
        filter = "sources";
        query = "";
        await close();
        if (page === "library") render();
        else location.hash = "library";
      }
      if (a === "extract") {
        const r = find(k, id);
        await edit("concepts", "", {
          title: r.title,
          body: r.body,
          journalId: k === "journals" ? id : "",
          convertedFrom: k === "inbox" ? id : undefined,
        });
      }
      if (a === "make-card") {
        const r = find("concepts", id);
        await edit("cards", "", {
          title: "คุณเข้าใจเรื่อง " + r.title + " อย่างไร?",
          conceptId: id,
          answer: r.body,
        });
      }
      if (a === "use")
        await edit("actions", "", {
          conceptId: id,
          title: title("concepts", id),
        });
      if (a === "project-action") await edit("actions", "", { projectId: id });
      if (a === "link")
        picker(
          "เชื่อมความรู้",
          select(
            "target",
            "แนวคิดที่เชื่อม",
            choices("concepts").filter(([v]) => v !== id),
          ) +
            select("relation", "ความสัมพันธ์", [
              ["สนับสนุน", "สนับสนุน"],
              ["ขัดแย้ง", "ขัดแย้ง"],
              ["ตัวอย่าง", "ตัวอย่าง"],
              ["ใช้ร่วมกัน", "ใช้ร่วมกัน"],
            ]) +
            area("reason", "สองแนวคิดนี้เกี่ยวกันอย่างไร?") +
            button("เชื่อมแนวคิด", "save-link", id, "", "primary"),
        );
      if (a === "save-link") {
        const to = $("#f-target").value,
          reason = $("#f-reason").value.trim(),
          type = $("#f-relation").value;
        if (!to || !reason) throw Error("เลือกแนวคิดและอธิบายเหตุผล");
        await change((x) => {
          if (
            x.links.some(
              (l) =>
                !l.deletedAt &&
                ((l.from === id && l.to === to) ||
                  (l.from === to && l.to === id)),
            )
          )
            throw Error("สองแนวคิดนี้เชื่อมกันอยู่แล้ว");
          x.links.push({ id: uid(), from: id, to, type, reason });
        });
        await detail("concepts", id);
      }
      if (a === "project-link")
        picker(
          "เพิ่มความรู้เข้าโปรเจ็กต์",
          select("target", "แนวคิด", choices("concepts")) +
            button("เพิ่ม", "save-project-link", id, "", "primary"),
        );
      if (a === "save-project-link") {
        const target = $("#f-target").value;
        if (!target) throw Error("เลือกแนวคิดก่อน");
        await change((x) => {
          const p = x.projects.find((p) => p.id === id);
          p.conceptIds = [...new Set([...(p.conceptIds || []), target])];
        });
        await detail("projects", id);
      }
      if (a === "unlink") {
        await change((x) => {
          x.links.find((l) => l.id === id).deletedAt = new Date().toISOString();
        });
        await close();
        render();
      }
      if (a === "delete") {
        if (confirm("ย้ายลงถังขยะ? รายการที่เชื่อมอยู่จะไม่ถูกลบ และกู้คืนรายการนี้ได้")) {
          await change(
            (x) =>
              (x[k].find((r) => r.id === id).deletedAt =
                new Date().toISOString()),
          );
          await close();
          render();
        }
      }
      if (a === "purge" || a === "empty-trash") {
        const all = a === "empty-trash";
        if (page !== "trash" || (!all && !labels[k])) return;
        const items = all ? trashItems(s) : trashItems(s, k, id);
        if (!items.length) return;
        const count = items.reduce((n, {record}) => n + (record.recallQuestions?.length || 0), 0);
        const target = all ? "ทุกอย่างในถังขยะ Book to Action (" + items.length + " รายการ)" : "“" + items[0].record.title + "”";
        const warning = (count ? "\nรวมโจทย์ในหนังสือ " + count + " ข้อ" : "") +
          (items.some(x => x.kind === "cards") ? "\nรวมประวัติของการ์ดที่ลบ" : "");
        if (!confirm("ลบ " + target + " ถาวร?" + warning + "\nการเชื่อมโยงที่เกี่ยวข้องจะถูกตัด กู้คืนจากถังขยะไม่ได้")) return;
        await change(x => purgeTrash(x, items));
        render();
        toast("ลบถาวรแล้ว " + items.length + " รายการ");
      }
      if (a === "restore") {
        await change((x) => delete x[k].find((r) => r.id === id).deletedAt);
        render();
      }
      if (a === "reveal") {
        revealed = true;
        render();
      }
      if (a === "rate") {
        if (!revealed) return;
        const cid = reviewId;
        await change((x) => {
          const i = x.cards.findIndex((c) => c.id === cid);
          x.cards[i] = rate(x.cards[i], Number(id));
          x.events.push({
            id: uid(),
            cardId: cid,
            score: Number(id),
            date: day(),
            at: new Date().toISOString(),
          });
        });
        reviewId = null;
        revealed = false;
        render();
      }
      if (a === "backup") {
        await flushDraft();
        await store.flush();
        const draft = await store.getDraft();
        download(
          "second-brain-" + day() + ".json",
          JSON.stringify(
            {
              format: "second-brain",
              version: 2,
              createdAt: new Date().toISOString(),
              data: s,
              draft,
            },
            null,
            2,
          ),
        );
        await change((x) => (x.settings.backupAt = day()));
        render();
      }
      if (a === "raw")
        download(
          "second-brain-raw-" + day() + ".json",
          JSON.stringify(await store.raw(), null, 2),
        );
      if (a === "markdown")
        download("second-brain-" + day() + ".md", markdown(s), "text/markdown");
      if (a === "update") {
        await updater.run();
      }
      if (a === "confirm-import") {
        const next = currentImport;
        download(
          "second-brain-before-restore-" + day() + ".json",
          JSON.stringify(
            { format: "second-brain", data: s, draft: await store.getDraft() },
            null,
            2,
          ),
        );
        s = await store.replace(next.data, next.draft || null);
        currentImport = null;
        await close();
        theme();
        render();
        toast("กู้คืนแล้ว สำรองข้อมูลก่อนหน้าให้แล้ว");
      }
    } catch (e) {
      toast(e.message);
    } finally {
      b.disabled = false;
    }
  });
  let currentImport = null;
  root.addEventListener("change", async (e) => {
    try {
      if (e.target.id === "f-mode") {
        const details = $("#form details");
        if (details) details.open = e.target.value === "deep";
      }
      if (e.target.id === "recovery-file") {
        const file = e.target.files[0];
        if (!file) return;
        const data = parseBackup(await file.text());
        if (!confirm("ตรวจไฟล์ผ่านแล้ว กู้คืนแทนที่ข้อมูลที่เปิดไม่ได้? ควรดาวน์โหลดข้อมูลดิบก่อน"))
          return;
        await recover(data);
        location.reload();
        return;
      }
      if (["theme", "size"].includes(e.target.id)) {
        await change((x) => (x.settings[e.target.id] = e.target.value));
      }
      if (e.target.id === "import") {
        const file = e.target.files[0];
        if (!file) return;
        const text = await file.text(),
          data = parseBackup(text),
          raw = JSON.parse(text);
        currentImport = {
          data,
          draft: raw.format === "second-brain" ? raw.draft : null,
        };
        picker(
          "ตรวจข้อมูลก่อนกู้คืน",
          `<p>ไฟล์: ${esc(file.name)}</p><p>ข้อมูลปัจจุบันจะถูกแทนที่ และส่งออกสำรองก่อนหน้าให้ก่อนดำเนินการ</p>${kinds
            .filter((k) => labels[k])
            .map((k) => `<p>${labels[k]}: ${data[k].length} รายการ</p>`)
            .join(
              "",
            )}${button("แทนที่ด้วยข้อมูลนี้", "confirm-import", "", "", "primary")}`,
        );
      }
    } catch (e) {
      toast(e.message);
    }
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close().catch((e) => toast(e.message));
  });

  $("#settings").onclick = () => (location.hash = "settings");
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flushDraft().catch(() => {});
  });
  window.addEventListener("beforeunload", (e) => {
    if ($("#save-status")?.textContent !== "บันทึกร่างแล้ว" && current) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  window.addEventListener("store-changed", () => {
    stale = true;
    toast("ข้อมูลเปลี่ยนจากอีกแท็บ เก็บร่างแล้วโหลดใหม่");
  });
  window.addEventListener("store-blocked", () => {
    stale = true;
    toast("ฐานข้อมูลกำลังเปลี่ยนรุ่น กรุณาปิดแท็บอื่นแล้วโหลดใหม่");
  });
  try {
    store = await openStore();
    s = store.read();
    theme();
  } catch (e) {
    main.innerHTML = `<h1>ยังเปิดพื้นที่ความคิดไม่ได้</h1><p>${esc(e.message)}</p><p>ข้อมูลเดิมยังไม่ถูกลบ หากเปิดเป็นไฟล์ ให้ใช้คำสั่ง npm start แล้วเปิดผ่าน localhost</p><p>เก็บสำเนาข้อมูลก่อนกู้คืน อย่าล้างข้อมูลเว็บไซต์</p><button id="recovery-raw">สำรองข้อมูลดิบ</button><label for="recovery-file">กู้คืนจาก JSON ที่ตรวจสอบได้</label><input id="recovery-file" type="file" accept=".json">`;
    $("#settings").disabled = true;
    $("#recovery-raw").onclick = async () => {
      try {
        download(
          "second-brain-recovery-" + day() + ".json",
          JSON.stringify(await rawRecovery(), null, 2),
        );
      } catch (error) {
        toast(error.message);
      }
    };
  }

  return {
    mount(route = "today") {
      page = route;
      if (s) {
        theme();
        render();
      }
    },
    async beforeLeave() {
      await close();
      await store?.flush();
    },
    async flush() {
      await flushDraft();
      await store?.flush();
    },
    hasUnsaved() {
      return !!current && $("#save-status")?.textContent !== "บันทึกร่างแล้ว";
    },
  };
}
