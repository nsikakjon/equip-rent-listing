// "Build" for hosts that need one: copies the static site into dist/. Nothing is compiled.
import { cpSync, rmSync, mkdirSync } from "node:fs";

const files = [".htaccess", "404.html", "index.html", "styles.css", "main.js", "chat.js", "config.js", "robots.txt", "sitemap.xml", "assets"];
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const f of files) cpSync(f, `dist/${f}`, { recursive: true });
console.log("Static site copied to dist/");
