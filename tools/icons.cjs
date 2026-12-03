// Development-only: render the source SVG into installation icons.
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    for (const size of [192, 512]) {
      await page.setViewportSize({ width: size, height: size });
      const svg = fs.readFileSync("assets/maskable.svg", "utf8");
      await page.setContent(
        "<style>body{margin:0}svg{width:100vw;height:100vh;display:block}</style>" +
          svg,
      );
      await page.screenshot({ path: `assets/icon-${size}.png` });
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
