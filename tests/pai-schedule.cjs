const assert=require('node:assert/strict');
const {route,readRows,weekFor,draft}=require('../rph-pai.js');
const header=['ميڠݢو','بيدڠ','ستندرد كاندوڠن','ستندرد ڤمبلاجرن'];
const row=['2 Kump A: 10.01.2027-14.01.2027 Kump B: 11.01.2027-15.01.2027','القرءان','1.1','1.1.1','هدف','نشاط'];
const merged=Object.assign(['','تسميع','ختم','سورة 77-95','هدف','نشاط'],{merges:[0]});
const data=readRows([[header,row,merged,['','عقيدة','3.1','3.1.1','هدف','نشاط']]]);
assert.equal(data.length,2);
assert.equal(weekFor(data,'2027-01-15','B'),2);
assert.equal(weekFor(data,'2027-01-15','A'),0);
assert.equal(weekFor(data,'2026-01-15','B'),0);
for(const [subject_code,end_time,k] of [['TAS','14:00','tas'],['P.I QURAN','13:30','quran'],['P.I QURAN','14:00','khatam'],['P.I ULUM','14:00','ulum'],['P.I JAWI','13:30','jawi'],['BM','13:30','']])
 assert.equal(route({subject_code,start_time:'13:00',end_time}),k);
assert(!JSON.stringify(draft(data[1],'tas')).includes('77-95'));
assert(JSON.stringify(draft(data[1],'khatam')).includes('77-95'));
assert.throws(()=>draft(data[0],'tas'));
assert.throws(()=>draft(data[0],'ulum'));
assert.throws(()=>draft({...data[1],sk:'ختم',field:''},'tas'));
