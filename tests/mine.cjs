// The printable timetable model (js/mine.js: build and its text helpers). Fictional data only.
//   node tests/mine.cjs
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path'), vm=require('vm');
const mem={};
const ctx={console,Date,JSON,Math,setTimeout,clearTimeout,location:{hash:'#mine'},addEventListener(){},
  document:{getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]},
  localStorage:{getItem:k=>(k in mem?mem[k]:null),setItem:(k,v)=>{ mem[k]=String(v); },removeItem:k=>{delete mem[k];}}};
ctx.window=ctx; vm.createContext(ctx);
for(const f of ['core','dynamic','modes','base','mine']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8'),ctx,{filename:f});
const A=ctx.APP, S=ctx.SWAP, M=A.mine; S.STORE.load();
const row=(t,day,p,g,sub,room)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:sub||'ค31104',group:g,room:room||'321',raw_cell:'',status:'VERIFIED',audit_note:''});
const act=(t,day,p,text)=>({teacher_id:t,teacher_name:'ครูทดสอบ '+t,day,period:String(p),subject:'',group:'',room:text,raw_cell:text,status:'NON_TEACHING',audit_note:''});
const rows=[row('0001','จันทร์',1,'4.2'),row('0001','จันทร์',2,'4.2'),row('0001','จันทร์',3,'4.10'),row('0001','อังคาร',4,'4.2'),row('0001','อังคาร',6,'4.2'),
  row('0001','พุธ',1,'4.2'),row('0001','พุธ',2,'4.2','ค30228'),act('0001','พฤหัสฯ',6,'ประชุม PLC งบประมาณ-งบประมาณ'),act('0001','พฤหัสฯ',7,'ประชุม PLC งบประมาณ-งบประมาณ'),
  row('0002','ศุกร์',2,'4.2','อ31101','400')];
assert.equal(S.STORE.commitSemester('2569/2','2026-11-02','2027-03-31','x',rows).ok,true);
const at=(m,d,p)=>m.days[d].cells.find(c=>c.p<=p && p<c.p+c.n);

// text helpers
assert.equal(M.classText('4.2'),'4/2'); assert.equal(M.classText('4.13S, 4.14'),'4/13S, 4/14'); assert.equal(M.classText('5.1, 5.2, 5.3'),'5 รวม 3 ห้อง');
assert.equal(M.courseType('ค31104'),'พื้นฐาน'); assert.equal(M.courseType('ค30228'),'เพิ่มเติม'); assert.equal(M.courseType('ค31201'),'เพิ่มเติม');   // year digit is not the type
assert.equal(M.courseType('I30201'),'เพิ่มเติม'); assert.equal(M.courseType(''),'');
let a=M.activity({raw_cell:'ชุมนุม ม.4-5-ที่ปรึกษา'}); assert.equal(a.name+'|'+a.note,'ชุมนุม ม.4-5|ที่ปรึกษา');
a=M.activity({raw_cell:'ประชุม PLC งบประมาณ-งบประมาณ'}); assert.equal(a.name+'|'+a.note,'ประชุม PLC งบประมาณ|');

// plain timetable: joined periods, one lunch column, empty 9th period left out, lunch never counted
let m=M.build('0001','',[]);
assert.equal(m.lunch,5); assert.equal(m.last,8); assert.equal(m.nTeach,7); assert.equal(m.nAct,2); assert.equal(m.nChanged,0);
assert.equal(at(m,0,1).n,2); assert.equal(at(m,0,3).n,1);
assert.equal(at(m,1,4).n,1); assert.equal(at(m,1,6).n,1);          // same lesson on both sides of lunch is not one block
assert.equal(at(m,2,1).n,1);                                          // same class, other subject: two blocks
assert.equal(at(m,3,6).n,2);
assert.equal(m.classes.map(c=>c.group+':'+c.n).join(),'4.2:6,4.10:1');

// a week with an approved swap: Monday 3 leaves, Friday 2 arrives; nobody else's week changes
const swap={id:'e',status:'อนุมัติแล้ว',kind:'แลกคาบ',me_id:'0001',me_name:'นายก ข',day_give:'จันทร์',per_give:'1',date_absent:'2026-12-14',subject_give:'ค31104',group_give:'4.2',room_give:'321',
  y_id:'0002',y_name:'นางค ง',y_sub:'อ31101',y_room:'400',day_back:'ศุกร์',per_back:'2',date_back:'2026-12-18',warnings:[]};
m=M.build('0001','2026-12-14',[swap]);
assert.equal(at(m,0,1).type,'out'); assert.equal(at(m,0,1).lesson.subject,'ค31104'); assert.equal(at(m,0,2).type,'teach'); assert.equal(at(m,0,2).n,1);
assert.equal(at(m,4,2).type,'in'); assert.equal(at(m,4,2).lesson.room,'321'); assert.equal(m.nTeach,7); assert.equal(m.nChanged,2); assert.equal(m.draft,false);
let y=M.build('0002','2026-12-14',[swap]);
assert.equal(at(y,0,1).type,'in'); assert.equal(at(y,0,1).lesson.subject,'อ31101'); assert.equal(at(y,0,1).lesson.room,'400'); assert.equal(at(y,4,2).type,'out');
assert.equal(M.build('0001','2026-12-21',[swap]).nChanged,0);
assert.equal(M.build('0001','',[swap]).nChanged,0);

// substitute without give-back, drafts, and two entries on one period
const cover=Object.assign({},swap,{id:'s',status:'เสนอ',kind:'สอนแทน',day_back:'',per_back:'',date_back:''});
m=M.build('0001','2026-12-14',[cover]); assert.equal(at(m,0,1).flag,'มีคนสอนแทน'); assert.equal(m.draft,true); assert.equal(m.nTeach,6);
y=M.build('0002','2026-12-14',[cover]); assert.equal(at(y,0,1).flag,'สอนแทน'); assert.equal(at(y,0,1).lesson.subject,'ค31104');
assert.equal(M.build('0001','2026-12-14',[swap,cover]).clash,true);

// holidays, when the semester has a list
const had=S.holidayOn; S.holidayOn=d=>d==='2026-12-14'?{date:d,name:'หยุดทดสอบ'}:null;
m=M.build('0001','2026-12-14',[]); assert.equal(m.days[0].holiday,'หยุดทดสอบ'); assert.equal(m.nTeach,4); assert.equal(m.lunch,5);
S.holidayOn=had;
// phone wallpaper: days go down, periods go across, the ground covers the whole picture, the clock area stays empty
const drawn=[], fills=[], g={measureText:s=>({width:String(s).length*parseInt(/(\d+)px/.exec(g.font)[1])*0.4}),fillText:(s,x,y)=>drawn.push({s:String(s),x,y}),fillRect:(...a)=>fills.push(a)};
for(const k of ['beginPath','roundRect','rect','fill','stroke','setLineDash','save','restore','translate','rotate']) g[k]=()=>{};
const cv={getContext:()=>g}; M.drawPhone(cv, M.build('0001','',[]), {week:''});
const pos=s=>drawn.find(q=>q.s===s), days=['จ.','อ.','พ.','พฤ.','ศ.'].map(pos), pers=['1','2','3','4','5','6','7','8','9'].map(pos);
assert.deepEqual(fills,[[0,0,1170,2532]]);
days.forEach((d,i)=>{ assert.equal(d.x,days[0].x); if(i) assert.ok(d.y>days[i-1].y); });
pers.forEach((d,i)=>{ assert.equal(d.y,pers[0].y); if(i) assert.ok(d.x>pers[i-1].x); });
assert.ok(drawn.filter(q=>q.y>0 && q.s!=='พักกลางวัน').every(q=>q.y>820 && q.y<2200));
console.log('mine: ok');
