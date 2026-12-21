// Copy only the offline demonstration assets, not the repository or teacher data.
import {mkdir,copyFile,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const out=resolve("dist-rph-ai-preview");
await mkdir(out,{recursive:true});
for(const name of ["ai-generation-panel.html","ai-control-panel.html","ai-generation-center.mjs","ai-generation-demo.mjs","ai-source-grounded.mjs","ai-weekly-rph.mjs","ai-weekly-docx.mjs","ai-control-center.mjs","ai-provider-manager-client.mjs","ai-provider-endpoint.mjs"]){
  await copyFile("experimental/"+name,out+"/"+name);
}
await writeFile(out+"/index.html",`<!doctype html><html lang="ms"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RPH Hub AI Preview</title><style>body{font:16px system-ui;margin:24px auto;padding:0 16px;max-width:640px;color:#25283a}a{display:block;padding:16px;margin:12px 0;border:1px solid #ddd;border-radius:10px;color:#403b85}p{line-height:1.5}</style><h1>RPH Hub AI Preview</h1><p>Simulasi sahaja. Tiada rekod guru sebenar, API key, panggilan AI, Drive atau Classroom.</p><a href="ai-generation-panel.html">AI Generation Center — jana, semak dan muat turun Word</a><a href="ai-control-panel.html">AI Control Center — tetapan guru dan pentadbir</a></html>`);
console.log("Static synthetic preview prepared:",out);

