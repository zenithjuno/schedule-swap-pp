// Leave rule (js/dynamic.js) and the two-tab save guard (js/core.js, patch P5).
//   node tests/leave-store.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={};   // one browser storage shared by both tabs
function tab(){
  const ctx={console,Date,JSON,Math,setTimeout,document:{getElementById:()=>null},
    localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];}}};
  ctx.window=ctx; vm.createContext(ctx);
  for(const f of ['core','dynamic','modes']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
  ctx.SWAP.STORE.load(); return ctx.SWAP;
}
const row=(t,day,p)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'ค1',group:'4.1',room:'321',raw_cell:'',status:'VERIFIED',audit_note:''});
const A=tab();
assert.equal(A.STORE.commitSemester('t','2026-11-02','2027-03-19','x',[row('0001','จันทร์',2),row('0001','อังคาร',1)]).ok,true);

// a full day covers the free periods as well as the taught ones
const day=(date,mode,periods)=>({date,mode,periods});
A.STORE.activeSemester().leaves=[{id:'r',teacherId:'0001',days:[
  day('2026-12-28','ทั้งวัน',['2']), day('2026-12-29','ครึ่งเช้า',['1']), day('2026-12-30','ครึ่งบ่าย',[]), day('2026-12-31','บางคาบ',['3'])]}];
const away=d=>[1,2,3,4,5,6,7,8,9].filter(p=>A.onLeave('0001',d,p)).join('');
assert.equal(away('2026-12-28'),'123456789');
assert.equal(away('2026-12-29'),'1234');
assert.equal(away('2026-12-30'),'56789');
assert.equal(away('2026-12-31'),'3');
assert.equal(away('2027-01-04'),'');
assert.equal(A.onLeave('0002','2026-12-28',1),false);
assert.equal(A.onLeave('','2026-12-28',1),false);          // off-roster substitute
assert.equal(A.STORE.save().ok,true);

// two tabs: the second save must not wipe the first
const B=tab(); let told=0; A.STORE.onStale=()=>{ told++; };
B.STORE.activeSemester().log.push({id:'fromB'}); assert.equal(B.STORE.save().ok,true);
A.STORE.activeSemester().log.push({id:'fromA'});
const r=A.STORE.save(); assert.equal(r.ok,false); assert.equal(r.stale,true); assert.equal(told,1);
assert.equal(A.STORE.save().ok,false);                     // still refused until reloaded
A.STORE.load(); assert.deepEqual(Array.from(A.STORE.activeSemester().log,e=>e.id),['fromB']);
A.STORE.activeSemester().log.push({id:'fromA'}); assert.equal(A.STORE.save().ok,true);
assert.equal(A.STORE.save().ok,true);                      // own saves never look stale
B.STORE.load(); assert.deepEqual(Array.from(B.STORE.activeSemester().log,e=>e.id),['fromB','fromA']);
console.log('Leave rule and two-tab guard passed');
