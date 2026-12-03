import { escapeHtml, localDate } from "../../../shared/utils/text.js";
import { download, readJsonFile } from "../../../platform/backup/file-io.js";
import { parseBackup } from "../domain/model.js";
import { rawProblems, recoverProblems } from "../services/recovery.js";
export function createProblemRecovery({ root, notify }, error) {
  const main = root.querySelector("main");
  root.addEventListener("click", async (e) => {
    if (!e.target.closest("#pf-raw-recovery")) return;
    try {
      download(`problem-finder-raw-${localDate()}.json`, {
        format: "problem-finder-raw",
        data: await rawProblems(),
      });
    } catch (error) {
      notify(error.message);
    }
  });
  root.addEventListener("change", async (e) => {
    if (e.target.id !== "pf-recovery-file") return;
    try {
      const file = e.target.files?.[0];
      if (!file) return;
      const data = parseBackup(await readJsonFile(file));
      if (
        !confirm(
          `กู้คืนค้นหาปัญหา ${data.entries.length} รายการ และ ${data.drafts.length} ร่างแทนข้อมูลที่เปิดไม่ได้? ข้อมูลหนังสือยังคงเดิม`,
        )
      )
        return;
      download(`problem-finder-before-recovery-${localDate()}.json`, {
        format: "problem-finder-raw",
        data: await rawProblems(),
      });
      await recoverProblems(data);
      location.reload();
    } catch (error) {
      notify(error.message);
    }
  });
  return {
    mount() {
      main.innerHTML = `<h1>ยังเปิดคลังปัญหาไม่ได้</h1><p>${escapeHtml(error.message)}</p><p>ข้อมูลเดิมยังไม่ถูกลบ เก็บสำเนาข้อมูลดิบก่อนกู้คืน</p><button id="pf-raw-recovery">สำรองข้อมูลปัญหาดิบ</button><label for="pf-recovery-file">กู้คืนจาก JSON ค้นหาปัญหา</label><input id="pf-recovery-file" type="file" accept=".json,application/json">`;
      root.querySelector("nav").innerHTML = "";
    },
    async flush() {},
    async beforeLeave() {},
    hasUnsaved: () => false,
  };
}
