const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const ctx={sourceRef:()=>'',snippet:s=>s};
for(const name of ['normalizeText','validSpCode','codeRegex','standardCodeText','dskpDetailForCode','crosscheckDskpCodes','isJawiInstruction','isMeasuredJawi']){
  const i=src.indexOf('function '+name+'(');
  assert.ok(i>=0);
  vm.runInNewContext(src.slice(i,src.indexOf('\nfunction ',i)),ctx);
}
for(const digits of ['١٫٢٫٣','۱۔۲۔۳','١\u200f. ٢ .٣','1.2.3']){
  const chunks=[{content:digits+' موريد ممباچ دڠن بتول'}];
  assert.ok(ctx.crosscheckDskpCodes(['1.2.3'],chunks).ok);
  assert.ok(!ctx.crosscheckDskpCodes(['1.2.4'],chunks).ok);
}
assert.ok(!ctx.crosscheckDskpCodes(['1.2.3'],[{content:'١١.٢.٣'}]).ok);
assert.ok(ctx.isJawiInstruction('حفظکن ايات يڠ بريکوت'));
assert.ok(!ctx.isJawiInstruction('حفظکن ايات يڠ'));
assert.ok(ctx.isMeasuredJawi('موريد ممباچ ٣ ايات دڠن بتول'));
assert.ok(!ctx.isMeasuredJawi('موريد ممباچ ايات'));
