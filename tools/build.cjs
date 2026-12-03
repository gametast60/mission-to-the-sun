const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const root = path.resolve(__dirname, "..");
const walk = (dir) =>
  fs
    .readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(dir + "/" + e.name) : [dir + "/" + e.name],
    );
const files = [
  "index.html",
  "manifest.json",
  ...walk("src"),
  ...walk("assets"),
].sort();
const template = fs.readFileSync(
  path.join(root, "tools/service-worker.template.js"),
  "utf8",
);
const hash = crypto.createHash("sha256").update(template);
for (const f of files)
  hash.update(f).update(fs.readFileSync(path.join(root, f)));
const rev = hash.digest("hex").slice(0, 20);
const output =
  `// Generated. Edit tools/service-worker.template.js instead.\nconst PREFIX='second-brain-'+self.registration.scope+'-';\nconst CACHE=PREFIX+${JSON.stringify(rev)};\nconst FILES=${JSON.stringify(files)};\n` +
  template;
const dest = path.join(root, "sw.js");
if (process.argv.includes("--check")) {
  if (!fs.existsSync(dest) || fs.readFileSync(dest, "utf8") !== output) {
    console.error("Offline files changed. Run npm run build.");
    process.exit(1);
  }
  console.log("Offline assets verified: " + files.length);
} else {
  fs.writeFileSync(dest, output);
  console.log("Built offline revision " + rev);
}
