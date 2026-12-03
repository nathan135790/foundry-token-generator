import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {repo} from "../scripts/release.mjs";
import {dependencyFixtureManifest,fixtureId} from "../scripts/dependency-fixture.mjs";
import {runDependencySmoke} from "../fixtures/dependency-test/main.js";
import {createRegistry} from "../src/api/registry.js";
import {generateNPC} from "../src/core/generator.js";

test("dependency fixture targets the development manifest and versioned assets",()=>{
  const m=JSON.parse(readFileSync("module.json","utf8"));
  const fixture=dependencyFixtureManifest(m,repo);
  assert.notEqual(fixture.id,m.id);
  assert.equal(fixture.id,fixtureId);
  assert.deepEqual(fixture.relationships.requires,[{id:m.id,type:"module",manifest:m.manifest,compatibility:{minimum:"0.2.0"}}]);
  assert.equal(fixture.compatibility.minimum,m.compatibility.minimum);
  assert.equal(fixture.manifest,"https://github.com/"+repo+"/releases/download/v"+m.version+"/dependency-test-module.json");
  assert.equal(fixture.download,"https://github.com/"+repo+"/releases/download/v"+m.version+"/dependency-test-module.zip");
});
test("consumer fixture registers and generates through the API contract",()=>{
  const registry=createRegistry();
  const api={version:"0.2.1",apiVersion:"1.1.0",registerBundle:b=>registry.register(b),
    getRegisteredProfiles:()=>registry.snapshot().profiles,
    generateNPC:(id,options)=>generateNPC(registry.snapshot(),id,options)};
  assert.equal(runDependencySmoke(api,true).generation,"passed");
  assert.equal(registry.snapshot().profiles[0].id,fixtureId+":profile");
  assert.throws(()=>runDependencySmoke(api,true),/Registration conflict/);
  assert.throws(()=>runDependencySmoke(null,true),/API\/version missing/);
});
test("consumer fixture skips GM-only generation for players",()=>{
  const registry=createRegistry();
  const api={version:"0.2.1",apiVersion:"1.1.0",registerBundle:b=>registry.register(b),
    getRegisteredProfiles:()=>registry.snapshot().profiles,
    generateNPC:()=>{throw new Error("must not generate as player");}};
  assert.equal(runDependencySmoke(api,false).generation,"skipped (not GM)");
});
