import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const project = dirname(fileURLToPath(import.meta.url));
const output = resolve(project, "../../public/excel-courses");
const args = process.argv.slice(2);
if (!args[0]) throw new Error("Pass the Data app runtime scripts directory, followed by an optional reviewed snapshot.");
const scripts = resolve(args[0]);
const manifest = JSON.parse(readFileSync(join(output, "data-app-build.json"), "utf8"));
const previous = JSON.parse(readFileSync(join(output, manifest.snapshot.path), "utf8"));
const updated = args[1] ? JSON.parse(readFileSync(resolve(args[1]), "utf8")) : previous;
const workspace = mkdtempSync(join(tmpdir(), "excel-courses-"));
const checkout = join(workspace, "app");
try {
  const snapshot = join(workspace, "reviewed.json");
  const reviewed = { ...updated, id: previous.id, buildStatus: "complete" };
  writeFileSync(snapshot, JSON.stringify(reviewed, null, 2) + "\n");
  execFileSync(process.execPath,[join(scripts,"prepare-data-app.mjs"),"--surface","dashboard","--output",checkout,"--snapshot",snapshot],{stdio:"inherit"});
  cpSync(join(project,"content"),join(checkout,"src/content"),{recursive:true});
  copyFileSync(join(project,"theme.css"),join(checkout,"src/theme.css"));
  copyFileSync(snapshot,join(checkout,"src/data.json"));
  const { buildPrebuiltDataApp } = await import(pathToFileURL(join(scripts,"data-app-build.mjs")).href);
  await buildPrebuiltDataApp({ projectDir:checkout, separateData:true, staticDemo:true });
  const built = join(checkout,"dist");
  const next = JSON.parse(readFileSync(join(built,"data-app-build.json"),"utf8"));
  mkdirSync(output,{recursive:true});
  for(const path of [next.snapshot.path,"index.html","data-app-build.json"]) copyFileSync(join(built,path),join(output,path));
  if (/^snapshot\.[a-f0-9]{64}\.json$/.test(manifest.snapshot.path) && manifest.snapshot.path !== next.snapshot.path && existsSync(join(output,manifest.snapshot.path))) rmSync(join(output,manifest.snapshot.path));
} finally {
  rmSync(workspace,{recursive:true,force:true});
}
