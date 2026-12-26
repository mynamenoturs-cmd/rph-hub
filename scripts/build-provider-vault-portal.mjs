// Build only the authenticated pilot login + manager assets, never the rest of the repository.
import {mkdir,copyFile,rm} from "node:fs/promises";
import {build} from "esbuild";
const dir="experimental/provider-vault/dist";
await rm(dir,{recursive:true,force:true});await mkdir(dir,{recursive:true});
for(const name of ["index.html","pilot.css"])await copyFile("experimental/provider-vault/portal/"+name,dir+"/"+name);
await build({entryPoints:["experimental/provider-vault/portal/pilot.mjs"],bundle:true,format:"esm",platform:"browser",target:["es2022"],outfile:dir+"/pilot.js",minify:true,legalComments:"none",sourcemap:false});
console.log("Authenticated pilot portal assets built.");
