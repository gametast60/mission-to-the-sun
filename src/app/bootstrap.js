import { modules } from "./module-registry.js";
import { createRouter } from "./router.js";
import { createShell } from "./shell.js";
import { createLifecycle } from "../platform/lifecycle.js";
import { createUpdater } from "../platform/pwa/updater.js";
import { registerPwa } from "../platform/pwa/registration.js";
import { restoreAppearance } from "../shared/ui/appearance.js";

restoreAppearance();

const shell = createShell(),
  lifecycle = createLifecycle(),
  instances = new Map();
let active = null;
const updater = createUpdater({
  serviceWorker: navigator.serviceWorker,
  flush: () => lifecycle.flush(),
  onState: shell.update,
  reload: () => location.reload(),
  storage: sessionStorage,
});
shell.setUpdater(() => updater.run());
let initialHash = location.hash;
if (!initialHash) {
  try {
    initialHash =
      localStorage.getItem("sb-last-module") === "problems"
        ? "#problems/home"
        : "#today";
  } catch {
    initialHash = "#today";
  }
  history.replaceState(null, "", initialHash);
}
const router = createRouter({
  initialHash,
  onError: (e) => shell.notify(e.message),
  navigate: async (route) => {
    if (shell.isBusy()) throw Error("รอการอัปเดตเสร็จก่อนสลับหน้า");
    if (active) {
      const root = document.getElementById(modules[active].rootId);
      root.inert = true;
      try {
        await instances.get(active).beforeLeave();
      } finally {
        root.inert = false;
      }
    }
    if (!instances.has(route.module)) {
      const config = modules[route.module],
        factory = await config.load();
      const instance = await factory({
        root: document.getElementById(config.rootId),
        updates: shell.updates,
        notify: shell.notify,
      });
      instances.set(route.module, instance);
      lifecycle.register(instance);
    }
    active = route.module;
    shell.showModule(active);
    instances.get(active).mount(route.page);
    try {
      localStorage.setItem("sb-last-module", active);
    } catch {
      /* Routing remains usable without preference storage. */
    }
  },
});
await router.start();
try {
  await registerPwa();
  if (await updater.verify()) shell.update("success");
  else {
    shell.updates.status = navigator.serviceWorker.controller
      ? "พร้อมใช้งานออฟไลน์"
      : "กำลังเตรียมไฟล์ออฟไลน์";
    navigator.serviceWorker.ready.then(() => {
      shell.updates.status = "พร้อมใช้งานออฟไลน์";
    });
  }
} catch (error) {
  shell.updates.status = error.message;
  shell.notify(error.message);
}
