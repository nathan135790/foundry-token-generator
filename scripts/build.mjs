import {mkdirSync,cpSync,rmSync} from "node:fs";
rmSync("dist",{recursive:true,force:true});
mkdirSync("dist/foundry-token-generator",{recursive:true});
for(const path of ["module.json","src","LICENSE","README.md","examples","docs"]) cpSync(path,"dist/foundry-token-generator/"+path,{recursive:true});
