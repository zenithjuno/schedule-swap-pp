// Deleting a leave round together with its swap entries, and undoing it (js/base.js: removeEntries / deleteEntry).
//   node tests/delete-round.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={}; let full=false;
const ctx={console,Date,JSON,Math,setTimeout,clearTimeout,location:{hash:'#plan'},addEventListener(){},
  document:{getElementById:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{ if(full) throw new Error('full'); mem[k]=String(v); },removeItem:k=>{delete mem[k];}}};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['core','dynamic','modes','base']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
const A=ctx.APP, S=ctx.SWAP; S.STORE.load(); A.toast=()=>{};
const row=(t,day,p)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'ค1',group:'4.1',room:'321',raw_cell:'',status:'VERIFIED',audit_note:''});
S.STORE.commitSemester('t','2026-11-02','2030-03-19','x',[row('0001','จันทร์',2),row('0001','จันทร์',3),row('0001','อังคาร',2),row('0002','พุธ',1)]);
const e=(id,date,per,o)=>Object.assign({id,created_at:'x',status:'เสนอ',me_id:'0001',me_name:'ก',day_give:'จันทร์',per_give:String(per),date_absent:date,
  kind:'สอนแทน',y_id:'0002',y_name:'ข',day_back:'',per_back:'',date_back:'',warnings:[]},o);
const sem=()=>S.STORE.activeSemester(), ids=()=>Array.from(A.log(),x=>x.id).join(), stored=()=>{ const d=S.CODEC.decode(mem[S.STORE_KEY]); return JSON.stringify([d.semesters[d.activeSemester].log.map(x=>x.id),d.semesters[d.activeSemester].leaves.map(x=>x.id)]); };
sem().leaves=[{id:'r1',teacherId:'0001',note:'',days:[{date:'2028-01-10',mode:'ทั้งวัน',periods:['2','3']}]},{id:'r2',teacherId:'0001',note:'',days:[{date:'2028-01-17',mode:'ทั้งวัน',periods:['2']}]}];
for(const x of [e('a','2028-01-10',2),e('b','2028-01-17',2),e('c','2028-01-10',3)]) assert.equal(A.commitEntry(x).ok,true);
assert.equal(A.setStatus('a','อนุมัติแล้ว').ok,true); assert.equal(A.setStatus('c','ยกเลิก').ok,true);
const own=Array.from(A.entriesOn('0001',['2028-01-10']),x=>x.id);
assert.deepEqual(own,['a','c']);                                          // approved and cancelled, not the other round's
assert.equal(A.entriesOn('0002',['2028-01-10']).length,0);                // the covering teacher's own leave is another matter

// round + entries go in one save; nothing is left behind, the other round is untouched
const before=stored(); let r=A.removeEntries(own,'r1');
assert.equal(r.ok,true); assert.equal(stored(),'[["b"],["r2"]]');
assert.equal(r.undo().ok,true); assert.equal(stored(),before); assert.equal(A.log()[0].status,'อนุมัติแล้ว');
assert.equal(r.undo().ok,false); assert.equal(stored(),before);           // once only

// only the round
r=A.removeEntries([],'r1'); assert.equal(stored(),'[["a","b","c"],["r2"]]'); assert.equal(r.undo().ok,true);

// a refused save changes nothing; an unknown round or entry is refused
full=true; assert.equal(A.removeEntries(own,'r1').ok,false); full=false;
assert.equal(ids(),'a,b,c'); assert.equal(sem().leaves.length,2);
assert.equal(A.removeEntries(own,'gone').ok,false); assert.equal(A.removeEntries(['zz']).ok,false); assert.equal(stored(),before);

// undo is refused when the period or the date was used again meanwhile
r=A.removeEntries(own,'r1'); assert.equal(A.commitEntry(e('n','2028-01-10',2)).ok,true);
assert.equal(r.undo().ok,false); assert.equal(ids(),'b,n'); assert.equal(A.deleteEntry('n').ok,true);
sem().leaves.push({id:'r3',teacherId:'0001',days:[{date:'2028-01-10',mode:'ทั้งวัน',periods:['2']}]});
assert.match(r.undo().error,/รอบการลาอื่น/); sem().leaves.pop(); assert.equal(r.undo().ok,true); assert.equal(stored(),before);

// one entry: เสนอ and ยกเลิก can be deleted, an approved one must be cancelled first
assert.match(A.deleteEntry('a').error,/ยกเลิก/); assert.equal(A.deleteEntry('c').ok,true); assert.equal(A.deleteEntry('b').ok,true);
assert.equal(A.setStatus('a','ยกเลิก').ok,true); assert.equal(A.deleteEntry('a').ok,true); assert.equal(ids(),'');
console.log('Delete round passed');
