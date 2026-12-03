export const request = (r) =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
export const transactionDone = (t) =>
  new Promise((resolve, reject) => {
    t.oncomplete = resolve;
    t.onabort = () =>
      reject(t.error || Error("ข้อมูลเปลี่ยนจากอีกแท็บ กรุณาโหลดใหม่ก่อนบันทึก"));
    t.onerror = () => {};
  });
