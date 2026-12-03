import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateReleaseManifest} from "../scripts/release.mjs";
const read=p=>JSON.parse(readFileSync(p));
test("release manifest points to matching immutable ZIP",()=>{const m=read("module.json"),p=read("package.json");assert.equal(validateReleaseManifest(m,p),"v"+p.version);assert.throws(()=>validateReleaseManifest({...m,download:"https://example.com/zip"},p));});
test("stable release and mismatched tag cannot publish",()=>{const m=read("module.json"),p=read("package.json");assert.throws(()=>validateReleaseManifest(m,p,"v1.0.0"));assert.throws(()=>validateReleaseManifest(m,p,"v0.1.0"));});
