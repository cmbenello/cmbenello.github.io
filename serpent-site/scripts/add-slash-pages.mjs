/*
  Makes /job/ work as well as /job. The build writes a page as job.html, which
  GitHub Pages serves at /job, but with a slash at the end it looks for
  job/index.html and answers 404. So every page gets a copy there.
  Runs by itself after `npm run build`.
*/

import { copyFile, mkdir, readdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
/** the home page already has its place, and error pages have no address */
const SKIP = /^(index|404|_.*)\.html$/;

const files = await readdir(OUT, { recursive: true });
const pages = files.filter((file) => file.endsWith(".html") && !SKIP.test(path.basename(file)));
for (const page of pages) {
  const folder = path.join(OUT, page.slice(0, -".html".length));
  await mkdir(folder, { recursive: true });
  await copyFile(path.join(OUT, page), path.join(folder, "index.html"));
}
console.log(`Also with a slash at the end: ${pages.map((page) => `/${page.slice(0, -5)}/`).join(", ")}`);
