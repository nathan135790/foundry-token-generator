import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validateReleaseManifest,validateStableReleaseManifest,repo} from "../scripts/release.mjs";
const read=p=>JSON.parse(readFileSync(p));
test("release manifest points to matching immutable ZIP",()=>{const m=read("module.json"),p=read("package.json");assert.equal(validateReleaseManifest(m,p),"v"+p.version);assert.throws(()=>validateReleaseManifest({...m,download:"https://example.com/zip"},p));});
test("stable release and mismatched tag cannot publish",()=>{const m=read("module.json"),p=read("package.json");assert.throws(()=>validateReleaseManifest(m,p,"v1.0.0"));assert.throws(()=>validateReleaseManifest(m,p,"v0.1.0"));});

test("stable candidate requires separate channel and matching stable version",()=>{const m=read("module.json"),p=read("package.json");const candidate={...m,version:"1.0.0",manifest:"https://github.com/"+repo+"/releases/latest/download/module.json",download:"https://github.com/"+repo+"/releases/download/v1.0.0/module.zip"};const pkg={...p,version:"1.0.0"};assert.equal(validateStableReleaseManifest(candidate,pkg),"v1.0.0");assert.throws(()=>validateReleaseManifest(candidate,pkg));assert.throws(()=>validateStableReleaseManifest(m,p));assert.throws(()=>validateStableReleaseManifest({...candidate,manifest:m.manifest},pkg));});
