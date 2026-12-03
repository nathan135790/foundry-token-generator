import {mkdirSync,copyFileSync,writeFileSync,readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
export const fixtureId = "foundry-token-generator-dependency-test";
export function dependencyFixtureManifest(module, repo) {
  const base = "https://github.com/" + repo + "/releases/download/v" + module.version;
  return {
    id: fixtureId, title: "Token Generator Dependency Test", version: module.version,
    description: "Development-only dependency installation and API smoke test.",
    compatibility: {minimum: module.compatibility.minimum},
    authors: module.authors, esmodules: ["main.js"],
    relationships: {requires: [{id: module.id, type: "module", manifest: module.manifest,
      compatibility: {minimum: "0.2.0"}}]},
    manifest: base + "/dependency-test-module.json",
    download: base + "/dependency-test-module.zip"
  };
}
export function packageDependencyFixture(module, repo) {
  const manifest = dependencyFixtureManifest(module, repo);
  const directory = "dist/" + fixtureId;
  mkdirSync(directory, {recursive: true});
  copyFileSync("fixtures/dependency-test/main.js", directory + "/main.js");
  copyFileSync("LICENSE", directory + "/LICENSE");
  const text = JSON.stringify(manifest, null, 2) + "\n";
  writeFileSync(directory + "/module.json", text);
  writeFileSync("dist/dependency-test-module.json", text);
  execFileSync("zip", ["-q", "-r", "../dependency-test-module.zip", "."], {cwd: directory});
  const entries = execFileSync("unzip", ["-Z1", "dist/dependency-test-module.zip"], {encoding: "utf8"}).trim().split("\n").sort();
  if (entries.join(",") !== "LICENSE,main.js,module.json") throw new Error("Invalid dependency fixture archive");
  const archived = execFileSync("unzip", ["-p", "dist/dependency-test-module.zip", "module.json"], {encoding: "utf8"});
  if (archived !== readFileSync("dist/dependency-test-module.json", "utf8")) throw new Error("Fixture manifest differs from archive");
  return manifest;
}
