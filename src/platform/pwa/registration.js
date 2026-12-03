export async function registerPwa() {
  if (!("serviceWorker" in navigator)) throw Error("เบราว์เซอร์นี้ไม่รองรับออฟไลน์");
  return navigator.serviceWorker.register("./sw.js", {
    updateViaCache: "none",
  });
}
