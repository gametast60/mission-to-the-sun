const { chromium } = require("@playwright/test");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const server = spawn(process.execPath, ["tools/serve.cjs"], {
    env: { ...process.env, PORT: "8791" },
    stdio: "pipe",
  });
  let browser;
  try {
    await new Promise((ok, no) => {
      server.stdout.on("data", (d) => {
        if (String(d).includes("http://")) ok();
      });
      server.on("error", no);
      server.on("exit", (c) => no(Error("server exit " + c)));
    });
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.goto("http://127.0.0.1:8791");
    await page
      .getByRole("button", { name: "＋ จดความคิด", exact: true })
      .click();
    await page
      .getByLabel("วันนี้เจออะไรที่อยากเก็บไว้?")
      .fill("ลองถามลูกค้าถึงปัญหาที่เคยเจอ");
    await page.getByRole("button", { name: "เก็บความคิด", exact: true }).click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: /กล่องรับความคิด/ }).click();
    await page.getByRole("button", { name: "เปิดอ่าน →", exact: true }).click();
    await page
      .getByRole("button", { name: "สกัดเป็นแนวคิด", exact: true })
      .click();
    await page.getByRole("button", { name: "เก็บบันทึก", exact: true }).click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.getByRole("link", { name: "คลัง", exact: false }).click();
    await page.getByRole("button", { name: "เปิดอ่าน →", exact: true }).click();
    await page
      .getByRole("button", { name: "เพิ่มเข้าทบทวน", exact: true })
      .click();
    await page.getByRole("button", { name: "เก็บบันทึก", exact: true }).click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "＋", exact: true }).click();
    await page.getByLabel("วันนี้เจออะไรที่อยากเก็บไว้?").fill("ร่างที่จะกลับมาเขียนต่อ");
    await page.getByText("บันทึกร่างแล้ว", { exact: true }).waitFor();
    await page.getByRole("button", { name: "ปิด", exact: true }).click();
    await page.reload();
    await page.getByRole("link", { name: "วันนี้", exact: false }).click();
    await page.getByRole("button", { name: "เขียนร่างต่อ" }).click();
    assert.equal(
      await page.getByLabel("วันนี้เจออะไรที่อยากเก็บไว้?").inputValue(),
      "ร่างที่จะกลับมาเขียนต่อ",
    );
    await page.getByRole("button", { name: "ปิด", exact: true }).click();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await context.setOffline(true);
    await page.reload();
    await page
      .getByRole("button", { name: "＋ จดความคิด", exact: true })
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    fs.mkdirSync("output", { recursive: true });
    await page.screenshot({ path: "output/mobile.png", fullPage: true });
    await context.setOffline(false);
    await page.getByRole("link", { name: "โปรเจ็กต์", exact: false }).click();
    await page
      .getByRole("button", { name: "＋ สร้างโปรเจ็กต์", exact: true })
      .click();
    await page.getByLabel("ชื่อ / ใจความสำคัญ").fill("ทดสอบร้านใหม่");
    await page.getByLabel("อยากทำอะไรให้สำเร็จ?").fill("รู้ว่าลูกค้าต้องการอะไร");
    await page.getByRole("button", { name: "เก็บบันทึก", exact: true }).click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "เปิดอ่าน →", exact: true }).click();
    await page
      .getByRole("button", { name: "＋ เลือกความรู้", exact: true })
      .click();
    await page.getByLabel("แนวคิด", { exact: true }).selectOption({ index: 1 });
    await page.getByRole("button", { name: "เพิ่ม", exact: true }).click();
    await page
      .getByRole("heading", { name: "ความรู้ที่ใช้", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "＋ การทดลอง", exact: true })
      .click();
    await page.getByLabel("ชื่อ / ใจความสำคัญ").fill("คุยกับลูกค้า");
    await page.getByLabel("ผลที่เกิดขึ้นจริง").fill("พบปัญหาใหม่");
    await page.getByLabel("สถานะ", { exact: true }).selectOption("done");
    await page.getByRole("button", { name: "เก็บบันทึก", exact: true }).click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page.getByRole("button", { name: "ตั้งค่า", exact: true }).click();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "สำรอง JSON", exact: true }).click();
    const backup = await downloadEvent,
      backupPath = await backup.path();
    const data = JSON.parse(fs.readFileSync(backupPath, "utf8"));
    assert.equal(data.data.projects.length, 1);
    assert.equal(data.data.actions[0].result, "พบปัญหาใหม่");
    await page.locator("#import").setInputFiles(backupPath);
    await page
      .getByRole("button", { name: "แทนที่ด้วยข้อมูลนี้", exact: true })
      .click();
    await page.locator("#editor").waitFor({ state: "hidden" });
    await page
      .getByText("กู้คืนแล้ว สำรองข้อมูลก่อนหน้าให้แล้ว", { exact: true })
      .waitFor();
    await page.getByRole("link", { name: "วันนี้", exact: false }).click();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: "output/desktop.png", fullPage: true });
    const problemFlow = require("./integration/problem-flow.cjs");
    const problemSnapshot = await problemFlow(page, context);
    const swOriginal = fs.readFileSync("sw.js", "utf8");
    try {
      fs.writeFileSync(
        "sw.js",
        swOriginal.replace("const CACHE=PREFIX+", 'const CACHE=PREFIX+"qa-"+'),
      );
      await page.getByRole("button", { name: "ตั้งค่า", exact: true }).click();
      const navigated = page.waitForEvent("load");
      await page
        .getByRole("button", { name: "ตรวจสอบ / ติดตั้งอัปเดต", exact: true })
        .click();
      await navigated;
      await page
        .getByRole("heading", { name: "ดูแลพื้นที่ความคิด", exact: true })
        .waitFor();
      const revision = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const channel = new MessageChannel();
            channel.port1.onmessage = (e) => resolve(e.data.revision);
            navigator.serviceWorker.controller.postMessage({ type: "STATUS" }, [
              channel.port2,
            ]);
          }),
      );
      assert.match(revision, /qa-/);
      await page
        .locator("#update-dialog")
        .getByRole("button", { name: "ปิด", exact: true })
        .click();
      assert.deepEqual(
        await problemFlow.snapshot(page, "problem-finder-v1"),
        problemSnapshot,
      );
      await page.getByRole("link", { name: "โปรเจ็กต์", exact: false }).click();
      await page
        .getByRole("heading", { name: "ทดสอบร้านใหม่", exact: true })
        .waitFor();
    } finally {
      fs.writeFileSync("sw.js", swOriginal);
    }
    await require("./integration/reading-flow.cjs")(page, context);
    assert.deepEqual(errors, []);
    console.log(
      "PASS capture/concept/card, draft reload, offline, project/actions, backup/restore, actual service-worker upgrade preserves data, mobile/desktop layout, no JS errors",
    );
  } finally {
    if (process.env.DEBUG_BROWSER) {
      for (const ctx of browser?.contexts() || [])
        for (const p of ctx.pages()) {
          console.log(
            await p.evaluate(() => ({
              hash: location.hash,
              text: document.body.innerText,
              routes: window.qaRoutes,
            })),
          );
          await p.screenshot({ path: "output/failure.png", fullPage: true });
        }
    }
    await browser?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
