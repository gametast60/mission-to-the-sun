import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
}
test("modules are independent and platform/shared contain no domain imports", () => {
  for (const file of walk("src").filter((f) => f.endsWith(".js"))) {
    const text = fs.readFileSync(file, "utf8");
    const imports = [
      ...text.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g),
    ].map((m) => path.resolve(path.dirname(file), m[1]));
    for (const target of imports) {
      const normalized = target.replaceAll("\\", "/"),
        source = file.replaceAll("\\", "/");
      if (source.includes("/problem-finder/"))
        assert.ok(!normalized.includes("/book-to-action/"), file);
      if (source.includes("/book-to-action/"))
        assert.ok(!normalized.includes("/problem-finder/"), file);
      if (
        source.startsWith("src/platform/") ||
        source.startsWith("src/shared/")
      )
        assert.ok(!normalized.includes("/modules/"), file);
    }
  }
});
