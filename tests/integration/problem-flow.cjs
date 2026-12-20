const assert = require("node:assert/strict");
const fs = require("node:fs");
async function snapshot(page, name) {
  return page.evaluate(async (name) => {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    try {
      const result = {};
      for (const key of [...db.objectStoreNames])
        result[key] = await new Promise((ok, no) => {
          const r = db.transaction(key).objectStore(key).getAll();
          r.onsuccess = () => ok(r.result);
          r.onerror = () => no(r.error);
        });
      return result;
    } finally {
      db.close();
    }
  }, name);
}
module.exports = async function problemFlow(page, context) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Book to Action", exact: true }).click();
  await page.getByRole("button", { name: "＋ จดความคิด", exact: true }).click();
  await page
    .getByLabel("วันนี้เจออะไรที่อยากเก็บไว้?")
    .fill("ร่างหนังสือต้องไม่หายเมื่อสลับส่วน");
  await page
    .locator("#editor")
    .getByRole("button", { name: "ค้นหาปัญหา", exact: true })
    .click();
  await page.getByRole("button", { name: "＋ บันทึกปัญหา", exact: true }).click();
  await page.locator("#pf-title").fill("คิวชำระเงินยาว");
  await page.locator("#pf-answer").fill("ลูกค้ารอชำระเงินประมาณ 20 นาที");
  await page.getByRole("link", { name: "Book to Action", exact: true }).click();
  await page
    .locator("#book-module")
    .getByRole("button", { name: "เขียนร่างต่อ", exact: true })
    .click();
  assert.equal(
    await page.getByLabel("วันนี้เจออะไรที่อยากเก็บไว้?").inputValue(),
    "ร่างหนังสือต้องไม่หายเมื่อสลับส่วน",
  );
  await page
    .locator("#editor")
    .getByRole("button", { name: "ค้นหาปัญหา", exact: true })
    .click();
  await page
    .locator("#problem-module")
    .getByRole("button", { name: "เขียนร่างต่อ", exact: true })
    .click();
  assert.equal(
    await page.locator("#pf-answer").inputValue(),
    "ลูกค้ารอชำระเงินประมาณ 20 นาที",
  );
  for (const [heading, answer] of [
    ["Question · ตั้งคำถาม", "มีช่องชำระเงินไม่พอ"],
    ["Investigate · วิเคราะห์", "ยังต้องเก็บข้อมูลช่วงอื่น"],
    ["Evaluate · ประเมิน", "ควรกลับไปตรวจสอบกับผู้ใช้"],
  ]) {
    await page.getByRole("button", { name: "ถัดไป →", exact: true }).click();
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    await page.locator("#pf-answer").fill(answer);
  }
  await page.locator("#pf-pin").check();
  await page.getByRole("button", { name: "บันทึกปัญหา", exact: true }).click();
  await page
    .getByRole("heading", { name: "คิวชำระเงินยาว", exact: true })
    .waitFor();
  const bookBefore = await snapshot(page, "second-brain-v2");
  await page
    .locator("#problem-module nav")
    .getByRole("link", { name: "เริ่มบันทึก", exact: false })
    .click();
  await page
    .getByRole("heading", { name: "เริ่มจากสิ่งที่สงสัย", exact: true })
    .waitFor();
  await page
    .locator("#problem-module nav")
    .getByRole("link", { name: "คลังปัญหา", exact: false })
    .click();
  await page.getByRole("button", { name: "แก้ไข", exact: true }).click();
  await page.locator("#pf-answer").fill("ลูกค้ารอชำระเงิน 25 นาที");
  await page.getByRole("button", { name: "เก็บร่างและกลับ", exact: true }).click();
  await page.reload();
  await page.locator('#problem-module nav').getByRole('link',{name:'เริ่มบันทึก',exact:false}).click();
  await page
    .locator("#problem-module")
    .getByRole("button", { name: "เขียนร่างต่อ", exact: true })
    .click();
  assert.equal(
    await page.locator("#pf-answer").inputValue(),
    "ลูกค้ารอชำระเงิน 25 นาที",
  );
  await context.setOffline(true);
  await page.reload();
  await page
    .locator("#problem-module")
    .getByRole("button", { name: "เขียนร่างต่อ", exact: true })
    .click();
  assert.equal(
    await page.locator("#pf-answer").inputValue(),
    "ลูกค้ารอชำระเงิน 25 นาที",
  );
  await page.getByRole("button", { name: "เก็บร่างและกลับ", exact: true }).click();
  await page
    .getByRole("link", { name: "คลังปัญหา", exact: false })
    .first()
    .click();
  await page.getByLabel("ค้นหาปัญหา", { exact: true }).fill("ไม่ตรงกับรายการ");
  await page.getByText("ยังไม่มีรายการที่ตรงกับการค้นหา", { exact: true }).waitFor();
  await page.getByLabel("ค้นหาปัญหา", { exact: true }).fill("คิว");
  await page
    .getByRole("heading", { name: "คิวชำระเงินยาว", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.screenshot({ path: "output/problem-mobile.png", fullPage: true });
  await context.setOffline(false);
  await page.getByRole("link", { name: "ตั้งค่าค้นหาปัญหา", exact: true }).click();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "สำรองปัญหา JSON", exact: true })
    .click();
  const file = await downloaded,
    backupPath = await file.path(),
    backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  assert.equal(backup.data.entries.length, 1);
  assert.equal(backup.data.drafts.length, 1);
  await page
    .getByRole("link", { name: "คลังปัญหา", exact: false })
    .first()
    .click();
  await page.getByRole("button", { name: "ย้ายลงถังขยะ", exact: true }).click();
  await page.getByRole("link", { name: "ตั้งค่าค้นหาปัญหา", exact: true }).click();
  await page.getByRole("link", { name: "ถังขยะปัญหา", exact: true }).click();
  await page.getByRole("button", { name: "กู้คืนปัญหา", exact: true }).click();
  await page.getByText("ยังไม่มีรายการที่ตรงกับการค้นหา", { exact: true }).waitFor();
  await page.getByRole("link", { name: "ตั้งค่าค้นหาปัญหา", exact: true }).click();
  for (const name of ["ลบถาวร","ล้างถังขยะทั้งหมด"]) {
    await page.getByRole("link",{name:"คลังปัญหา",exact:false}).first().click();
    await page.getByRole("button",{name:"ย้ายลงถังขยะ",exact:true}).click();
    await page.getByRole("link",{name:"ตั้งค่าค้นหาปัญหา",exact:true}).click();
    await page.getByRole("link",{name:"ถังขยะปัญหา",exact:true}).click();
    await page.getByRole("button",{name,exact:true}).click();
    await page.getByText("ยังไม่มีรายการที่ตรงกับการค้นหา",{exact:true}).waitFor();
    await page.getByRole("link",{name:"ตั้งค่าค้นหาปัญหา",exact:true}).click();
    if(name==="ลบถาวร"){
      await page.locator("#pf-restore").setInputFiles(backupPath);
      await page.getByRole("button",{name:"ยืนยัน",exact:true}).click();
      await page.locator("#pf-restore").waitFor();
    }
  }
  await page.locator("#pf-restore").setInputFiles(backupPath);
  await page.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await page
    .getByRole("heading", { name: "ข้อมูลค้นหาปัญหา", exact: true })
    .waitFor();
  assert.deepEqual(await snapshot(page, "second-brain-v2"), bookBefore);
  const legacy = {
    version: 1,
    cycle: 2,
    completedDays: 5,
    entries: [
      {
        id: "legacy-test",
        createdAt: "2026-11-02T00:00:00Z",
        answers: ["ปัญหาต้นทาง", "คำถามเดิม", "หลักฐาน", "ประเมิน"],
        unknown: [false, false, false, false],
        review: true,
      },
    ],
    draft: {
      answers: ["ร่างจากต้นทาง", "", "", ""],
      unknown: [false, true, true, true],
      createdAt: "2026-11-03T00:00:00Z",
    },
  };
  const payload = {
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy)),
  };
  await page.locator("#pf-import").setInputFiles(payload);
  await page
    .getByText("เพิ่ม 2 รายการ / ข้ามรายการซ้ำ 0 รายการ", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await page
    .getByRole("heading", { name: "ข้อมูลค้นหาปัญหา", exact: true })
    .waitFor();
  await page.locator("#pf-import").setInputFiles(payload);
  await page
    .getByText("เพิ่ม 0 รายการ / ข้ามรายการซ้ำ 2 รายการ", { exact: true })
    .waitFor();
  await page.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await page
    .getByRole("heading", { name: "ข้อมูลค้นหาปัญหา", exact: true })
    .waitFor();
  await page.locator("#pf-restore").setInputFiles({
    name: "wrong.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ format: "second-brain", version: 2, data: {} }),
    ),
  });
  await page
    .getByText("เลือกไฟล์สำรองของค้นหาปัญหาเท่านั้น", { exact: true })
    .waitFor();
  const problems = await snapshot(page, "problem-finder-v1");
  assert.equal(problems.state[0].entries.length, 2);
  assert.equal(problems.state[0].drafts.length, 2);
  assert.deepEqual(await snapshot(page, "second-brain-v2"), bookBefore);
  await page
    .getByRole("link", { name: "คลังปัญหา", exact: false })
    .first()
    .click();
  await page.getByLabel("ค้นหาปัญหา", { exact: true }).fill("");
  assert.doesNotMatch(
    await page.locator("#problem-module").innerText(),
    /Challenge|Streak|Pipeline|365|360|30 วัน/,
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: "output/problem-desktop.png", fullPage: true });
  await page.getByRole("link", { name: "Book to Action", exact: true }).click();
  return problems;
};
module.exports.snapshot = snapshot;
