import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {validateConfiguration} from "../src/core/generator.js";
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);}
for(const file of ["src","tests","scripts","fixtures"].flatMap(walk).filter(f=>/\.(m?js)$/.test(f))) execFileSync(process.execPath,["--check",file],{stdio:"inherit"});
const manifest=JSON.parse(readFileSync("module.json")),pkg=JSON.parse(readFileSync("package.json"));
if(manifest.id!==pkg.name||manifest.version!==pkg.version||manifest.compatibility.minimum!=="13") throw new Error("Invalid manifest");
for(const file of ["examples/librarian.json","examples/starter.json","examples/advanced.json"]) validateConfiguration(JSON.parse(readFileSync(file)));
