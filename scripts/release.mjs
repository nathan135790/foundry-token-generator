import {readFileSync,writeFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {packageDependencyFixture} from "./dependency-fixture.mjs";
export const repo="nathan135790/foundry-token-generator";
export function validateReleaseManifest(manifest,pkg,tag="v"+pkg.version){
  if(!/^v0\.\d+\.\d+$/.test(tag)) throw new Error("Only 0.x development releases are authorized");
  if(manifest.id!=="foundry-token-generator"||pkg.name!==manifest.id||tag!=="v"+manifest.version||manifest.version!==pkg.version) throw new Error("Version mismatch");
  if(manifest.manifest!=="https://raw.githubusercontent.com/"+repo+"/main/module.json"||manifest.download!=="https://github.com/"+repo+"/releases/download/"+tag+"/module.zip") throw new Error("Manifest URLs do not match release");
  return tag;
}
// Stable candidates are local artifacts only; the development publisher never calls this validator.
export function validateStableReleaseManifest(manifest,pkg,tag="v"+pkg.version){
  if(!/^v[1-9]\d*\.\d+\.\d+$/.test(tag)) throw new Error("Stable candidate must have a stable version >= 1.0.0");
  if(manifest.id!=="foundry-token-generator"||pkg.name!==manifest.id||tag!=="v"+manifest.version||manifest.version!==pkg.version) throw new Error("Version mismatch");
  if(manifest.manifest!=="https://github.com/"+repo+"/releases/latest/download/module.json"||manifest.download!=="https://github.com/"+repo+"/releases/download/"+tag+"/module.zip") throw new Error("Stable manifest URLs do not match release");
  return tag;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const manifest=JSON.parse(readFileSync("module.json")),pkg=JSON.parse(readFileSync("package.json"));
  const stableCandidate=process.argv[2]==="--stable-candidate";
  const tag=stableCandidate?validateStableReleaseManifest(manifest,pkg):validateReleaseManifest(manifest,pkg,process.argv[2]);
  execFileSync(process.execPath,["scripts/build.mjs"],{stdio:"inherit"});
  writeFileSync("dist/module.json",JSON.stringify(manifest,null,2)+"\n");
  execFileSync("zip",["-q","-r","../module.zip","."],{cwd:"dist/foundry-token-generator",stdio:"inherit"});
  const entries=execFileSync("unzip",["-Z1","dist/module.zip"],{encoding:"utf8"}).split("\n");
  if(!entries.includes("module.json")||!entries.includes("src/main.js")||entries.some(e=>e.startsWith("tests/")||e.startsWith(".github/")||e.startsWith("node_modules/"))) throw new Error("Invalid archive structure");
  const bundled=JSON.parse(execFileSync("unzip",["-p","dist/module.zip","module.json"],{encoding:"utf8"}));
  if(JSON.stringify(bundled)!==JSON.stringify(manifest)) throw new Error("Archive manifest differs");
  if(!stableCandidate) packageDependencyFixture(manifest,repo);
  console.log("Packaged "+tag+(stableCandidate?" (local stable candidate; not published)":" with dependency test fixture"));
}
