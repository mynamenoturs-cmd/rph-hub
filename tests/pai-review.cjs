const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app-v03334-original.js','utf8');
const ctx={};
for(const fn of ['normalizeText','standardCodeText','validSpCode','extractSkSp','isMeasuredJawi','isLogicalObjectiveText','isJawiInstruction','isGenericBookReference','cleanSourceActivityPhrase','calcCandidateConfidence','sourceRef']){
 const i=src.indexOf('function '+fn+'(');
 vm.runInNewContext(src.slice(i,src.indexOf('\nfunction ',i)),ctx);
}
vm.runInNewContext(src.slice(src.indexOf('const paiCopies='),src.indexOf('function paiWordRows'))+';this.refs=paiRefs;',ctx);
const header=['ميڠݢو','بيدڠ / ماس','ستندرد كاندوڠن','ستندرد ڤمبلاجرن','اوبجيكتيف'];
const r=['2 Kump A:','القرءان','1.1 سورة الكافرون','1.1.1','اية 3-1 دڠن بتول'];
const a=['','عقيدة','3.1 العليم دان الحكيم','3.1.2','ممباچ دليل نقلي'];
a.merges=[0];
assert.equal(ctx.paiFields([header,r,a],2).length,2);
assert.equal(ctx.paiFields([header,r,a],3).length,0);
assert.equal(ctx.paiFields([header,[...r.slice(0,4),'اية 4-5']],2).length,0);
for(const [dp,pdf,pg,field,title,standard,obj,crit,act] of Object.values(ctx.refs)){
 assert(ctx.isLogicalObjectiveText('موريد داڤت '+obj+'.'),obj);
 assert(ctx.isLogicalObjectiveText('موريد داڤت '+crit+'.'),crit);
 assert(!ctx.isGenericBookReference('BT m/s '+pg+': موريد '+act+'.'),act);
}
module.exports=ctx;
