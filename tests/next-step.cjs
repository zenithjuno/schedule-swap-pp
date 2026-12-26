// What a leave round says to do next (js/plan.js: roundStep) and the one-step status button (js/base.js: nextStatus).
//   node tests/next-step.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={}; let now=1e12;
class FakeDate extends Date{ static now(){ return now; } }
const ctx={console,Date:FakeDate,JSON,Math,setTimeout,clearTimeout,location:{hash:'#plan'},addEventListener(){},
  document:{getElementById:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{ mem[k]=String(v); },removeItem:k=>{delete mem[k];}}};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['core','dynamic','modes','base','plan']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
const A=ctx.APP, S=ctx.SWAP; S.STORE.load(); A.toast=()=>{}; A.rerender=()=>{}; let told=null; A.tell=t=>{ told=t; };
const row=(t,day,p)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'ค1',group:'4.1',room:'321',raw_cell:'',status:'VERIFIED',audit_note:''});
S.STORE.commitSemester('t','2026-11-02','2030-03-19','x',[row('0001','จันทร์',2),row('0001','จันทร์',3),row('0002','พุธ',1),row('0003','พุธ',1)]);
const round={id:'r',teacherId:'0001',note:'',days:[{date:'2028-01-10',mode:'ทั้งวัน',periods:['2','3']}]}; S.STORE.activeSemester().leaves=[round];
const e=(id,per,y)=>({id,created_at:'x',status:'เสนอ',me_id:'0001',me_name:'ก',day_give:'จันทร์',per_give:String(per),date_absent:'2028-01-10',kind:'สอนแทน',y_id:y,y_name:'ข'+y,day_back:'',per_back:'',date_back:'',warnings:[]});
const step=r=>{ r=r||round; const by={done:0,wait:0,prop:0,todo:0}; let tot=0,cov=0;
  r.days.forEach(d=>d.periods.forEach(p=>{ tot++; const x=A.entryAt('0001',d.date,p).entry; if(x){ cov++; by[A.ST[x.status].c]++; } else by.todo++; }));
  const s=A.roundStep(r,{tot,cov,by},A.nextOpen(r)); return [s.cur, s.btn?s.btn.href:null]; };
const press=id=>{ now+=1000; A.acts.nextStatus({getAttribute:()=>id}); return S.findLogEntry(id).e.status; };

assert.deepEqual(step({...round,days:[{date:'2028-01-10',mode:'บางคาบ',periods:[]}]}),[1,null]);   // no periods ticked yet: nothing to press
assert.deepEqual(step(),[1,'#pick/2028-01-10/2']);
assert.equal(A.commitEntry(e('a',2,'0002')).ok,true); assert.deepEqual(step(),[1,'#pick/2028-01-10/3']);
assert.equal(A.commitEntry(e('b',3,'0003')).ok,true); assert.deepEqual(step(),[2,'#packet/0001/0002']);
assert.equal(press('a'),'รออนุมัติ'); assert.deepEqual(step(),[2,'#packet/0001/0003']);          // on to the next teacher
assert.equal(press('b'),'รออนุมัติ'); assert.deepEqual(step(),[3,'#form/0001/r']);

// a double click moves one step, not two
now+=1000; A.acts.nextStatus({getAttribute:()=>'a'}); assert.equal(S.findLogEntry('a').e.status,'อนุมัติแล้ว');
A.setStatus('a','เสนอ'); now+=1000; A.acts.nextStatus({getAttribute:()=>'a'}); now+=200; A.acts.nextStatus({getAttribute:()=>'a'});
assert.equal(S.findLogEntry('a').e.status,'รออนุมัติ');
assert.equal(press('a'),'อนุมัติแล้ว'); assert.equal(press('b'),'อนุมัติแล้ว'); assert.deepEqual(step(),[4,'#timetable/0001/r']);
assert.equal(press('a'),'อนุมัติแล้ว'); assert.equal(A.nextBtn(S.findLogEntry('a').e),''); assert.equal(told,null);   // finished: no button, no change

// cancelling sends the round back to step 1
A.setStatus('b','ยกเลิก'); assert.deepEqual(step(),[1,'#pick/2028-01-10/3']); assert.equal(A.nextBtn(S.findLogEntry('b').e),'');
console.log('Next step passed');
