// Holidays and no-class days (js/dynamic.js, js/modes.js, js/base.js) and the next open period (js/plan.js).
//   node tests/holidays.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={}; let full=false;
const ctx={console,Date,JSON,Math,setTimeout,clearTimeout,location:{hash:'#plan'},addEventListener(){},
  document:{getElementById:()=>null,addEventListener(){},querySelectorAll:()=>[]},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{ if(full) throw new Error('full'); mem[k]=String(v); },removeItem:k=>{delete mem[k];}}};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['core','dynamic','modes','base','plan']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
const A=ctx.APP, S=ctx.SWAP; S.STORE.load(); A.toast=()=>{};
const row=(t,day,p,g)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'ค1',group:g||'4.1',room:'321',raw_cell:'',status:'VERIFIED',audit_note:''});
S.STORE.commitSemester('t','2026-11-02','2027-03-19','x',[row('0001','พฤหัสฯ',2),row('0001','จันทร์',2),row('0001','จันทร์',6,'4.2'),row('0002','พฤหัสฯ',4)]);
const list=()=>Array.from(S.holidaysOf(),x=>x.date).join();

// fixed-date holidays: 5 Dec 2026 is a Saturday, so Monday the 7th stands in for it
assert.deepEqual(Array.from(S.fixedHolidays('2026-11-02','2027-03-19'),x=>x.date),['2026-12-07','2026-12-10','2026-12-31','2027-01-01']);
// 31 Dec 2022 / 1 Jan 2023 were Saturday and Sunday: the two next working days, in order
assert.deepEqual(Array.from(S.fixedHolidays('2022-12-20','2023-01-31'),x=>x.date),['2023-01-02','2023-01-03']);
assert.equal(S.fixedHolidays('2027-01-04','2027-01-31').length,0);

// add / rename / refuse
assert.equal(S.holidaysAdd('2026-12-31','2027-01-04','ปีใหม่').n,3);                 // the weekend is skipped
assert.equal(list(),'2026-12-31,2027-01-01,2027-01-04');
assert.equal(S.holidaysAdd('2027-01-04','2027-01-04','ชดเชย').ok,true); assert.equal(S.holidaysOf().length,3); assert.equal(S.holidayOn('2027-01-04').name,'ชดเชย');
for(const [f,t] of [['',''],['2027-01-09','2027-01-10'],['2027-01-06','2027-01-05'],['2026-11-02','2027-03-01']]) assert.equal(S.holidaysAdd(f,t,'x').ok,false);
full=true; assert.equal(S.holidaysAdd('2027-01-06','2027-01-06','x').ok,false); full=false;
assert.equal(S.holidaysOf().length,3);                                                // a refused save changes nothing
S.STORE.load(); S.ensureSemesterDerived(S.STORE.activeSemester(),S.STORE.data.settings); A.invalidate(); assert.equal(S.holidaysOf().length,3);                // survives a reload

// saving a swap that needs teaching on a holiday is refused, either end
const e=o=>Object.assign({id:'e',created_at:'x',status:'เสนอ',me_id:'0001',me_name:'ก',day_give:'จันทร์',per_give:'2',date_absent:'2026-12-28',kind:'แลกคาบ',
  y_id:'0002',y_name:'ข',day_back:'พฤหัสฯ',per_back:'4',date_back:'2026-12-31',warnings:[]},o);
assert.match(A.commitEntry(e()).error,/วันหยุด \(ปีใหม่\)/);
assert.match(A.commitEntry(e({date_absent:'2027-01-04',date_back:'2027-01-07'})).error,/วันหยุด/);
assert.equal(A.commitEntry(e({date_back:'2027-01-07'})).ok,true);

assert.equal(A.canEdit(e({date_absent:'2027-01-04'})),false);                          // on a holiday: cancel, not edit

// a leave round: holidays need no cover, and are skipped when the round is made
assert.deepEqual(Array.from(S.leaveDatesBetween('2026-12-28','2027-01-07','0001')),['2026-12-28','2027-01-07']);
S.STORE.activeSemester().leaves=[{id:'r',teacherId:'0001',days:[{date:'2026-12-31',mode:'ทั้งวัน',periods:['2']},{date:'2026-12-28',mode:'ทั้งวัน',periods:['2','6']},{date:'2027-01-07',mode:'ทั้งวัน',periods:['2']}]}];
assert.deepEqual(Array.from(S.auditActive().uncovered,u=>u.date+'/'+u.period).sort(),['2026-12-28/6','2027-01-07/2']);
const R=S.STORE.activeSemester().leaves[0], at=(d,p)=>{ const x=A.nextOpen(R,d,p); return x&&x.date+'/'+x.per; };
assert.equal(at('2026-12-28','2'),'2026-12-28/6'); assert.equal(at('2026-12-28','6'),'2027-01-07/2');
assert.equal(at('2027-01-07','2'),'2026-12-28/6');                                    // past the last one: back to the first still open
assert.equal(A.nextOpen(undefined,'2026-12-28','2'),null);
// whole-day substitutes know about them too
assert.equal(S.activeModes().planSubstitutes({teacherId:'0001',date:'2026-12-31',dateProposed:'2026-12-23'}).code,'date-excluded');
console.log('Holidays passed');
