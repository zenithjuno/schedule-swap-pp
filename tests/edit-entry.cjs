// Editing a saved proposal in place (js/base.js: replaceEntry / undoReplace / saveProposal).
//   node tests/edit-entry.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={}; let full=false;
const ctx={console,Date,JSON,Math,setTimeout,clearTimeout,location:{hash:'#plan'},addEventListener(){},
  document:{getElementById:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{ if(full) throw Object.assign(new Error('full'),{name:'QuotaExceededError'}); mem[k]=String(v); },removeItem:k=>{delete mem[k];}}};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['core','dynamic','modes','base']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
const A=ctx.APP, S=ctx.SWAP; S.STORE.load();
let toast=null; A.toast=(msg,o)=>{ toast={msg,o:o||{}}; }; A.rerender=()=>{}; A.tell=(t,b)=>{ toast={msg:t+b,o:{}}; };
const row=(t,day,p,g)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'ค1',group:g||'4.1',room:'321',raw_cell:'',status:'VERIFIED',audit_note:''});
assert.equal(S.STORE.commitSemester('t','2026-11-02','2030-03-19','x',[row('0001','จันทร์',2),row('0001','จันทร์',3),row('0002','อังคาร',1),row('0003','พุธ',4)]).ok,true);
const swap=o=>Object.assign({id:'new',created_at:'2028-01-02T00:00:00Z',status:'เสนอ',me_id:'0001',me_name:'ก',day_give:'จันทร์',per_give:'2',date_absent:'2028-01-10',
  kind:'แลกคาบ',y_id:'0002',y_name:'ข',day_back:'อังคาร',per_back:'1',date_back:'2028-01-11',warnings:[]},o);
const cover=o=>swap(Object.assign({kind:'สอนแทน',day_back:'',per_back:'',date_back:''},o));
const log=()=>A.log(), stored=()=>{ const d=S.CODEC.decode(mem[S.STORE_KEY]); return d.semesters[d.activeSemester].log; };

assert.equal(A.commitEntry(swap({id:'e1',created_at:'2028-01-01T00:00:00Z'})).ok,true);
assert.equal(A.commitEntry(swap({id:'e2',per_give:'3',y_id:'0003',y_name:'ค',day_back:'พุธ',per_back:'4',date_back:'2028-01-12'})).ok,true);
assert.match(A.commitEntry(swap({id:'dup'})).error,/แก้ไข/);                       // a second entry for the period is still refused

// same partner, next week: the entry's own slots do not block it; id, place and creation time stay
let r=A.replaceEntry('e1',swap({date_back:'2028-01-18'}));
assert.equal(r.ok,true,r.error);
assert.deepEqual(log().map(e=>e.id).join(),'e1,e2');
assert.equal(log()[0].date_back,'2028-01-18'); assert.equal(log()[0].created_at,'2028-01-01T00:00:00Z');
assert.equal(stored()[0].date_back,'2028-01-18');
assert.equal(A.undoReplace(r).ok,true); assert.equal(stored()[0].date_back,'2028-01-11');
assert.equal(A.undoReplace(r).ok,false);                                              // once only

// refused edits leave the old entry exactly as it was
const before=JSON.stringify(log());
assert.match(A.replaceEntry('e1',cover({y_id:'0001x',per_give:'3'})).error,/คาบเดิม/);
assert.match(A.replaceEntry('e1',swap({y_id:'0003',y_name:'ค',day_back:'พุธ',per_back:'4',date_back:'2028-01-12'})).error,/ชนกับรายการ/);
S.STORE.activeSemester().leaves=[{id:'r',teacherId:'0001',days:[{date:'2028-01-25',mode:'ทั้งวัน',periods:[]}]}];
assert.match(A.replaceEntry('e1',swap({date_back:'2028-01-25'})).error,/ลาอยู่/);
full=true; assert.equal(A.replaceEntry('e1',swap({date_back:'2028-01-18'})).ok,false); full=false;
assert.equal(JSON.stringify(log()),before);
assert.equal(A.replaceEntry('gone',swap()).ok,false);

// approved → เสนอ on edit; undo restores the approval without counting it twice
assert.equal(A.setStatus('e1','อนุมัติแล้ว').ok,true); const n=S.STORE.data.approvedSinceBackup;
r=A.saveProposal(cover({}),'e1'); assert.equal(r.ok,true);
assert.equal(log()[0].status,'เสนอ'); assert.equal(S.isSubOnly(log()[0]),true); assert.match(toast.msg,/แก้ไขข้อเสนอแล้ว/);
toast.o.undo(); assert.equal(log()[0].status,'อนุมัติแล้ว'); assert.equal(log()[0].date_back,'2028-01-11'); assert.equal(S.STORE.data.approvedSinceBackup,n);

// undo is refused once somebody else took the old slot
r=A.replaceEntry('e1',cover({y_id:'',y_name:'คนนอก',y_note:'ฝึกสอน'})); assert.equal(r.ok,true);
assert.equal(A.replaceEntry('e2',swap({per_give:'3',date_back:'2028-01-11'})).ok,true);
assert.match(A.undoReplace(r).error,/ชนกับรายการ/); assert.equal(log()[0].y_name,'คนนอก');

// what counts as the same arrangement, and what may be edited
assert.equal(A.sameDeal(swap(),swap({status:'อนุมัติแล้ว'})),true);
assert.equal(A.sameDeal(swap(),swap({date_back:'2028-01-18'})),false);
assert.equal(A.sameDeal(swap(),cover()),false);
assert.equal(A.sameDeal(cover({y_id:'',y_name:'ก'}),cover({y_id:'',y_name:'ข'})),false);
assert.equal(A.canEdit(swap({status:'ยกเลิก'})),false);
assert.equal(A.canEdit(swap({status:'อนุมัติแล้ว',date_absent:'2020-01-06',date_back:'2020-01-07'})),false);
assert.equal(A.setStatus('e1','ยกเลิก').ok,true); assert.equal(A.replaceEntry('e1',swap()).ok,false);
console.log('Edit saved entry passed');
