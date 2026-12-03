import { escapeHtml } from "../shared/utils/text.js";
import { updateText } from "../platform/pwa/update-state.js";
export function createShell() {
  const toast = document.querySelector("#toast"),
    dialog = document.querySelector("#update-dialog");
  let timer,
    busy = false,
    run = () => {};
  const notify = (text) => {
    toast.textContent = text;
    toast.style.display = "block";
    clearTimeout(timer);
    timer = setTimeout(() => (toast.style.display = "none"), 5000);
  };
  const updates = { status: "กำลังเตรียมออฟไลน์", run: () => run() };
  function update(state, detail = {}) {
    busy = ["checking", "downloading", "activating"].includes(state);
    updates.status = updateText(state, detail);
    const status = document.querySelector("#update-status");
    if (status) status.textContent = updates.status;
    dialog.innerHTML = `<div class="sheet"><h2>อัปเดตแอป</h2><p role="status" aria-live="polite">${escapeHtml(updates.status)}</p>${state === "downloading" && detail.total ? `<progress value="${Number(detail.completed)}" max="${Number(detail.total)}"></progress>` : ""}<div class="row">${state === "error" ? '<button data-shell="update">ลองอีกครั้ง</button>' : ""}<button data-shell="close-update" ${busy ? "disabled" : ""}>ปิด</button></div></div>`;
    if (!dialog.open) dialog.showModal();
  }
  dialog.addEventListener("cancel", (e) => {
    if (busy) e.preventDefault();
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest('[data-shell="update"]')) {
      e.preventDefault();
      run();
    }
    if (e.target.closest('[data-shell="close-update"]') && !busy)
      dialog.close();
  });
  return {
    notify,
    updates,
    update,
    setUpdater(fn) {
      run = fn;
    },
    showModule(id) {
      document
        .querySelectorAll("[data-module-root]")
        .forEach((el) => (el.hidden = el.dataset.moduleRoot !== id));
      document.querySelectorAll("[data-module-link]").forEach((el) => {
        el.classList.toggle("active", el.dataset.moduleLink === id);
        el.setAttribute(
          "aria-current",
          el.dataset.moduleLink === id ? "page" : "false",
        );
      });
    },
    isBusy: () => busy,
  };
}
