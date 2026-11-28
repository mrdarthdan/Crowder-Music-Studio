// Builds www/ for the iPhone/iPad app from the web files at the top of the repo
// (the same ones that go on vPages), plus the app-only pieces in native/.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const www = join(root, "www"), nm = join(root, "node_modules");
rmSync(www, { recursive: true, force: true });
mkdirSync(join(www, "vendor"), { recursive: true });
for (const f of ["index.html", "styles.css", "js", "native"]) cpSync(join(root, f), join(www, f), { recursive: true });
const capjs = join(nm, "@capacitor/core/dist/capacitor.js");
if (!existsSync(capjs)) throw new Error("missing @capacitor/core; run npm install");
cpSync(capjs, join(www, "vendor", "capacitor.js"));

function edit(file, pairs) {
  const p = join(www, file);
  let s = readFileSync(p, "utf8");
  for (const [from, to] of pairs) {
    if (!s.includes(from)) throw new Error(`${file}: expected ${from}`);
    s = s.split(from).join(to);
  }
  writeFileSync(p, s);
}
edit("index.html", [
  ['<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'],
  ['<link rel="stylesheet" href="styles.css">', '<link rel="stylesheet" href="styles.css">\n<link rel="stylesheet" href="native/app.css">'],
  ['<script src="js/core.js"></script>', '<script src="vendor/capacitor.js"></script>\n<script src="native/app.js"></script>\n<script src="js/core.js"></script>'],
]);
// Shared links and email links point at the website (window.WEB_URL, set in native/app.js).
const site = "(window.WEB_URL || location.href.split('#')[0])";
edit("js/create.js", [["location.href.split('#')[0]", site]]);
edit("js/sync.js", [["location.href.split('#')[0]", site], ["return location.origin + location.pathname;", "return window.WEB_URL || (location.origin + location.pathname);"]]);
console.log("www/ is ready");
