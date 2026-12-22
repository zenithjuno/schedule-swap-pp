/* หน้า “พิมพ์ตารางของฉัน” (#mine): one teacher's timetable as a clean A4 landscape sheet
   (colour or ink-saving) or a phone wallpaper. Either the plain semester timetable or one real
   week with the swaps applied. Read-only: nothing here changes the store.
   build() makes a plain model; sheetHTML() and drawPhone() only draw it. */
(function(){
  'use strict';
  var A=window.APP, S=A.S, h=A.h, ui=A.ui, icon=A.icon;
  var my=A.mine={tid:'', mode:'term', style:'color', week:'', sim:false};
  var PKEY='swap_print_mine';
  try{ var sv=JSON.parse(localStorage.getItem(PKEY)||'{}'); if(sv.tid) my.tid=String(sv.tid); if(/^(color|ink|phone)$/.test(sv.style)) my.style=sv.style; }catch(_){ my.style='color'; }
  function remember(){ try{ localStorage.setItem(PKEY, JSON.stringify({tid:my.tid, style:my.style})); }catch(_){ return; } }

  // bell times printed on the school's own timetable (55-minute periods from 08:30)
  var BELL=['', '8:30–9:25','9:25–10:20','10:20–11:15','11:15–12:10','12:10–13:05','13:05–14:00','14:00–14:55','14:55–15:50','15:50–16:45'];
  // [fill, text] per class, in class order; the same class keeps its colour on every sheet
  var PAL=[['#bfe8d5','#0a4633'],['#c4dcf8','#0b3a6e'],['#f9c0a9','#5c1c09'],['#f7e08a','#4d3a00'],['#d9cff7','#35246e'],['#f8c6dc','#5f1238'],['#b4e4ea','#0a424a'],['#dbe5a6','#3a4410']];
  var OTHER=['#e3e7ec','#1f2937'];

  /* ───────── model ───────── */
  // "4.2" → 4/2 · "4.13S, 4.14" → 4/13S, 4/14 · a whole grade together → รวม 14 ห้อง
  function classText(g){
    var a=String(g||'').split(',').map(function(x){ return x.trim().replace('.','/'); }).filter(Boolean);
    return a.length>2 ? a[0].split('/')[0]+' รวม '+a.length+' ห้อง' : a.join(', ');
  }
  // course code ค31104: the third digit is the course type (1 พื้นฐาน, 2 เพิ่มเติม)
  function courseType(code){ var m=/^\D\s*\d\d(\d)\d\d$/.exec(String(code||'').trim()); return m?({1:'พื้นฐาน',2:'เพิ่มเติม'}[m[1]]||''):''; }
  // "ชุมนุม ม.4-5-ที่ปรึกษา" → name + note; a note that only repeats the name is dropped
  function activity(row){
    var t=String(row.raw_cell||row.room||row.subject||'กิจกรรม').trim(), i=t.lastIndexOf('-');
    var name=i>0?t.slice(0,i).trim():t, note=i>0?t.slice(i+1).trim():'';
    if(note && name.indexOf(note)>=0) note='';
    return {name:name, note:note};
  }
  function lesson(subject, group, room){ return {subject:subject||'', group:group||'', room:room||''}; }
  // one swap entry seen from this teacher's side: the lesson that leaves or arrives, and where it went or came from
  function change(m){
    var e=m.e, sub=S.isSubOnly(e), draft=e.status!=='อนุมัติแล้ว';
    var mine=lesson(e.subject_give, e.group_give, e.room_give), theirs=lesson(e.y_sub, e.group_give, e.y_room||e.room_back);
    var atGive=A.dShort(e.date_absent)+' คาบ '+e.per_give, atBack=e.date_back?A.dShort(e.date_back)+' คาบ '+e.per_back:'';
    if(m.role==='meOut') return {type:'out', draft:draft, lesson:mine, flag:sub?'มีคนสอนแทน':'ย้ายออก', note:sub?(S.isExternalSub(e)?A.partnerLabel(e):A.short(e.y_name)||e.y_id):'ไป '+atBack};
    if(m.role==='yOut') return {type:'out', draft:draft, lesson:theirs, flag:'ย้ายออก', note:'ไป '+atGive};
    if(m.role==='yIn') return {type:'in', draft:draft, lesson:sub?mine:theirs, flag:sub?'สอนแทน':'ย้ายเข้า', note:sub?'แทน '+(A.short(e.me_name)||e.me_id):'จาก '+atBack};
    return {type:'in', draft:draft, lesson:mine, flag:'ย้ายเข้า', note:'จาก '+atGive};
  }
  function sameCell(a,b){
    if(a.type!==b.type) return false;
    if(a.type==='teach') return a.lesson.subject===b.lesson.subject && a.lesson.group===b.lesson.group && a.lesson.room===b.lesson.room;
    return a.type==='act' && a.name===b.name && a.note===b.note;
  }
  // weekStart '' = the plain semester timetable
  function build(tid, weekStart, entries){
    var eng=A.eng(), out={days:[], last:8, lunch:0, classes:[], nTeach:0, nAct:0, nChanged:0, draft:false, clash:false}, seen={}, lunches={};
    S.DAYS.forEach(function(dy){
      var date=weekStart?S.ttDateForDay(weekStart, dy):'', hol=date&&S.holidayOn?S.holidayOn(date):null, cells=[], L=+eng.displayLunch(tid, dy);
      for(var p=1;p<=9;p++){
        var row=eng.row(tid, dy, String(p)), ms=date?A.ttMatches(tid, date, p, entries||[]):[], c;
        if(row && row.status!=='NON_TEACHING') seen[row.group]=(seen[row.group]||0)+1;   // colours come from the plain timetable
        if(hol) c={type:'free'};
        else if(ms.length>1) c={type:'clash', count:ms.length};
        else if(ms.length) c=change(ms[0]);
        else if(!row) c={type:p===L?'lunch':'free'};
        else if(row.status==='NON_TEACHING'){ c=activity(row); c.type='act'; }
        else c={type:'teach', lesson:lesson(row.subject, row.group, row.room)};
        c.p=p; c.n=1; cells.push(c);
        if(c.type==='teach'||c.type==='in') out.nTeach++;
        if(c.type==='act') out.nAct++;
        if(ms.length && !hol) out.nChanged++;
        if(c.draft) out.draft=true;
        if(c.type==='clash') out.clash=true;
        if(p===9 && c.type!=='free' && c.type!=='lunch') out.last=9;
      }
      if(!hol) lunches[cells[L-1] && cells[L-1].type==='lunch' ? L : 'x']=1;
      out.days.push({name:dy, date:date, holiday:hol?hol.name||'วันหยุด':'', cells:cells});
    });
    var lk=Object.keys(lunches); if(lk.length===1 && lk[0]!=='x') out.lunch=+lk[0];   // same free lunch every day → one narrow column
    out.days.forEach(function(d){
      d.cells=d.cells.filter(function(c){ return c.p<=out.last && c.p!==out.lunch; }).reduce(function(a,c){
        var q=a[a.length-1];
        if(q && q.p+q.n===c.p && sameCell(q,c)) q.n++; else a.push(c);
        return a; }, []);
    });
    out.classes=Object.keys(seen).sort(function(a,b){ return a.localeCompare(b,'en',{numeric:true}); })
      .map(function(g,i){ return {group:g, n:seen[g], color:PAL[i%PAL.length]}; });
    return out;
  }
  function colorOf(m, group){ for(var i=0;i<m.classes.length;i++) if(m.classes[i].group===group) return m.classes[i].color; return OTHER; }
  my.build=build; my.classText=classText; my.courseType=courseType; my.activity=activity;

  /* ───────── A4 sheet ───────── */
  function termText(label){ var m=/^(\d{4})\/(\d)$/.exec(String(label||'')); return m?m[2]+'/'+m[1]:String(label||'—'); }
  function deptText(tid){
    var n={}, eng=A.eng(); S.DAYS.forEach(function(d){ for(var p=1;p<=9;p++){ var r=eng.row(tid,d,String(p)); if(r && r.status!=='NON_TEACHING'){ var k=S.deptOf(r.subject); if(k) n[k]=(n[k]||0)+1; } } });
    var k=Object.keys(n).sort(function(a,b){ return n[b]-n[a]; })[0]; return k?S.deptName(k):'';
  }
  function bigClass(g){ var t=classText(g), n=t.length; return '<div class="my-n'+(n>7?' xs':(n>4?' sm':''))+'"><small>ม.</small>'+h(t)+'</div>'; }
  function cellHTML(m, c, at){
    var box=function(cls, html, color){ return '<div class="my-c '+cls+'" style="'+at+(color?';--b:'+color[0]+';--t:'+color[1]:'')+'">'+html+'</div>'; };
    if(c.type==='free') return box('', '');
    if(c.type==='lunch') return box('my-act', '<span>พักกลางวัน</span>');
    if(c.type==='clash') return box('my-act my-clash', '<b>สอนซ้อน '+c.count+' รายการ</b><span>แก้รายการแลกคาบก่อนใช้</span>');
    if(c.type==='act') return box('my-act'+(c.name.length>14 && c.n===1?' long':''), '<b>'+h(c.name)+'</b>'+(c.note?'<span>'+h(c.note)+'</span>':''));
    var l=c.lesson, dr=c.draft?' my-draft':'';
    if(c.type==='out') return box('my-out'+dr, '<div class="my-s"><b>'+h(c.flag)+(c.draft?' (ร่าง)':'')+'</b></div><div class="my-gone">'+h((l.subject?l.subject+' ':'')+'ม.'+classText(l.group))+'</div><div class="my-m2">'+h(c.note)+'</div>');
    var tp=courseType(l.subject), tag=tp?'<span class="my-tag'+(tp==='พื้นฐาน'?' base':'')+'"><span>'+tp+'</span></span>':'';
    if(c.type==='in') return box('my-k my-in'+dr, '<div class="my-s"><span>'+h(l.subject)+'</span><span class="my-tag base"><span>'+h(c.flag)+(c.draft?' (ร่าง)':'')+'</span></span></div>'+bigClass(l.group)+
      '<div class="my-m2">'+(l.room?'ห้อง '+h(l.room)+'<br>':'')+h(c.note)+'</div>', colorOf(m, l.group));
    return box('my-k', '<div class="my-s"><span>'+h(l.subject)+'</span>'+tag+'</div>'+bigClass(l.group)+
      '<div class="my-m"><span>'+(l.room?'ห้อง '+h(l.room):'')+'</span>'+(c.n>1?'<b>'+c.n+' คาบติด</b>':'')+'</div>', colorOf(m, l.group));
  }
  function sheetHTML(m, o){
    var cols=[], i, g='', K=function(p){ return p+1; };
    for(i=1;i<=m.last;i++) cols.push(i===m.lunch?'10mm':'minmax(0,1fr)');
    var wide=(275-20-(m.lunch?10:0))/(m.last-(m.lunch?1:0));
    g+='<div class="my-c my-th my-corner" style="grid-area:1/1"></div>';
    for(i=1;i<=m.last;i++) g+='<div class="my-c my-th" style="grid-area:1/'+K(i)+'">'+(i===m.lunch?'<b>'+i+'</b>':'<b>คาบ '+i+'</b><span>'+BELL[i]+'</span>')+'</div>';
    if(m.lunch) g+='<div class="my-c my-lunch" style="grid-area:2/'+K(m.lunch)+'/7/'+(K(m.lunch)+1)+'">พักกลางวัน '+BELL[m.lunch]+'</div>';
    m.days.forEach(function(d, r){
      g+='<div class="my-c my-day" style="grid-area:'+(r+2)+'/1">'+h(d.name)+(d.date?'<span>'+h(A.dShort(d.date).replace(/^\S+\s/,''))+'</span>':'')+'</div>';
      if(d.holiday) g+='<div class="my-c my-act my-hol" style="grid-area:'+(r+2)+'/2/auto/'+(m.last+2)+'"><b>วันหยุด</b><span>'+h(d.holiday)+'</span></div>';
      else d.cells.forEach(function(c){ g+=cellHTML(m, c, 'grid-area:'+(r+2)+'/'+K(c.p)+'/auto/span '+c.n); });
    });
    var foot=m.classes.length<=8?m.classes.map(function(c){ return '<div><i style="background:'+c.color[0]+'"></i><b>ม.'+h(classText(c.group))+'</b>'+(o.week?'':' '+c.n+' คาบ')+'</div>'; }).join(''):'';
    var sum=o.week ? 'สัปดาห์นี้สอน <b>'+m.nTeach+'</b> คาบ '+(m.nChanged?'เปลี่ยนจากตารางปกติ <b>'+m.nChanged+'</b> คาบ':'ไม่มีคาบที่เปลี่ยน')
                   : 'สอน <b>'+m.nTeach+'</b> คาบ + กิจกรรม <b>'+m.nAct+'</b> คาบ = <b>'+(m.nTeach+m.nAct)+'</b> คาบ/สัปดาห์';
    return '<section class="my-sheet'+(o.ink?' ink':'')+(m.classes.length>5?' many':'')+'" style="--k:'+Math.min(1, wide/35).toFixed(3)+'"><header class="my-head"><div><h2>ตารางสอน '+h(o.name)+'</h2><p>'+(o.dept?'กลุ่มสาระการเรียนรู้'+h(o.dept)+' ':'')+'โรงเรียนพิษณุโลกพิทยาคม</p></div>'+
      '<div class="r">'+(o.week?'<p><b>สัปดาห์ '+h(A.span(o.week, S.ttAddDays(o.week,4)))+'</b></p><p>ภาคเรียนที่ '+h(termText(o.term))+'</p>'
        :'<p><b>ภาคเรียนที่ '+h(termText(o.term))+'</b></p>'+(o.asOf?'<p>ข้อมูลตาราง ณ '+h(S.formatBE(o.asOf,false))+'</p>':''))+
      (m.draft?'<p class="my-stamp">ร่าง: มีข้อเสนอที่ยังไม่อนุมัติ</p>':'')+'</div></header>'+
      '<div class="my-grid" style="grid-template-columns:20mm '+cols.join(' ')+'">'+g+'</div><footer class="my-foot">'+foot+'<div class="sum">'+sum+'</div></footer></section>';
  }

  /* ───────── phone wallpaper (1170 × 2532, the top third left clear for the clock) ───────── */
  var SHORT=[[/^คุณธรรม/,'คุณธรรมฯ'],[/สาธารณประโยชน์/,'สาธาฯ'],[/^ประชุม/,'ประชุม'],[/^ชุมนุม/,'ชุมนุม'],[/^ลูกเสือ/,'ลูกเสือฯ'],[/ทักษะชีวิต/,'ทักษะชีวิต'],[/^ปฏิบัติ/,'หน้าที่ฯ']];
  function shortAct(n){ for(var i=0;i<SHORT.length;i++) if(SHORT[i][0].test(n)) return SHORT[i][1]; return n; }
  function drawPhone(cv, m, o){
    cv.width=1170; cv.height=2532; var c=cv.getContext('2d'), F='"TH Sarabun New","Thonburi",sans-serif';
    function text(t,x,y,sz,col,al,bold,max){ c.fillStyle=col; c.textAlign=al||'left'; c.textBaseline='alphabetic';
      do{ c.font=(bold?'700 ':'400 ')+sz+'px '+F; sz-=2; }while(max && sz>20 && c.measureText(t).width>max); c.fillText(t,x,y); }
    function rect(x,y,w,hh,fill,stroke,dash){ c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,hh,15); else c.rect(x,y,w,hh);
      if(fill){ c.fillStyle=fill; c.fill(); } if(stroke){ c.lineWidth=4; c.strokeStyle=stroke; c.setLineDash(dash?[14,10]:[]); c.stroke(); c.setLineDash([]); } }
    c.fillStyle='#101c2c'; c.fillRect(0,0,1170,2532);
    var X0=150, W=188, GAP=9, TOP=880, H=m.last===9?148:168, LH=m.lunch?64:H, y=[], p, yy=TOP;
    for(p=1;p<=m.last;p++){ y[p]=yy; yy+=(p===m.lunch?LH:H)+GAP; }
    if(o.week) text('สัปดาห์ '+A.span(o.week, S.ttAddDays(o.week,4)), 1126, TOP-(m.draft?150:100), 42, '#b9c6d6', 'right');
    if(m.draft) text('ร่าง: มีข้อเสนอที่ยังไม่อนุมัติ', 1126, TOP-96, 38, '#f7c98a', 'right', true);
    for(p=1;p<=m.last;p++){
      if(p===m.lunch){ text('พักกลางวัน', X0+(5*W+4*GAP)/2, y[p]+44, 36, '#b9c6d6', 'center'); continue; }
      text(String(p), X0-20, y[p]+52, 48, '#ffffff', 'right', true); text(BELL[p].split('–')[0], X0-20, y[p]+96, 38, '#b9c6d6', 'right');
    }
    m.days.forEach(function(d,i){
      var x=X0+i*(W+GAP);
      text({'จันทร์':'จ.','อังคาร':'อ.','พุธ':'พ.','พฤหัสฯ':'พฤ.','ศุกร์':'ศ.'}[d.name], x+W/2, TOP-28, 52, '#ffffff', 'center', true);
      if(d.holiday){ rect(x+2,y[1],W-4,yy-GAP-y[1],'#101c2c','#6d7f95'); text('วันหยุด', x+W/2, y[3], 42, '#dbe4ee', 'center', true, W-20); return; }
      d.cells.forEach(function(q){
        var e=q.p+q.n-1, hh=y[e]+(e===m.lunch?LH:H)-y[q.p], mid=y[q.p]+hh/2;
        if(q.type==='free'){ rect(x,y[q.p],W,hh,'#1a2a3e'); return; }
        if(q.type==='lunch'){ text('พัก', x+W/2, mid+12, 36, '#b9c6d6', 'center'); return; }
        if(q.type==='clash'){ rect(x+2,y[q.p]+2,W-4,hh-4,'','#ff8f7a'); text('สอนซ้อน', x+W/2, mid+12, 42, '#ff8f7a', 'center', true, W-20); return; }
        if(q.type==='act'){ rect(x+2,y[q.p]+2,W-4,hh-4,'','#6d7f95'); text(shortAct(q.name), x+W/2, mid+13, 42, '#dbe4ee', 'center', true, W-20); return; }
        var cl=classText(q.lesson.group);
        if(q.type==='out'){ rect(x+2,y[q.p]+2,W-4,hh-4,'','#6d7f95',true); text(cl, x+W/2, mid-4, 44, '#8fa0b5', 'center', false, W-20); text(q.flag==='ย้ายออก'?'ย้ายออก':'มีคนแทน', x+W/2, mid+42, 36, '#dbe4ee', 'center', false, W-16); return; }
        var k=colorOf(m, q.lesson.group); rect(x,y[q.p],W,hh,k[0]);
        if(q.type==='in') rect(x+3,y[q.p]+3,W-6,hh-6,'','#ffffff',q.draft);
        text(cl, x+W/2, mid+2, 66, k[1], 'center', true, W-24); text(q.type==='in'?q.flag:(courseType(q.lesson.subject)||q.lesson.subject), x+W/2, mid+46, 38, k[1], 'center', false, W-24);
      });
    });
  }
  my.drawPhone=drawPhone;

  /* ───────── page ───────── */
  function weeks(meta){
    var now=S.ttWeekStart(S.todayISO()), a=S.ttWeekStart(meta.startDate)||S.ttAddDays(now,-28), b=S.ttWeekStart(meta.endDate)||S.ttAddDays(now,84), out=[];
    for(var w=a;w && w<=b && out.length<60;w=S.ttAddDays(w,7)) out.push(w);
    return out;
  }
  function defaultWeek(list){   // on a weekend the useful week is the coming one
    var t=S.todayISO(), w=S.ttWeekStart(S.weekdayThai(t)?t:S.ttAddDays(t,2));
    return list.indexOf(w)>=0?w:(w<list[0]?list[0]:list[list.length-1]);
  }
  function current(){
    var sem=A.sem(), t=A.teacher(my.tid), wk=my.mode==='week'?my.week:'';
    var entries=my.sim?A.live():A.log().filter(function(e){ return e.status==='อนุมัติแล้ว'; });
    return {m:build(my.tid, wk, entries), o:{ink:my.style==='ink', week:wk, name:t?t.name:my.tid, dept:deptText(my.tid), term:sem.meta.label, asOf:String(sem.meta.importedAt||'').slice(0,10)}};
  }
  function fileName(o){ return ('ตารางสอน_'+S.stripTitle(o.name)+'_'+(o.week?S.fnTag(o.week):termText(o.term))).replace(/[\/\\\s]+/g,'-'); }
  function radio(name, val, cur, chg, label){ return '<label><input type="radio" name="'+name+'" value="'+val+'" data-chg="'+chg+'"'+(val===cur?' checked':'')+'><span>'+label+'</span></label>'; }
  A.pages.mine={
    nav:'timetable',
    render:function(){
      var sem=A.sem(), head='<header class="page-head no-print"><div><a class="backlink" href="#timetable">'+icon('back')+'ตารางสอนรายสัปดาห์</a><h1>พิมพ์ตารางของฉัน</h1><p>ตารางหน้าเดียว ใช้ติดโต๊ะ แจก หรือตั้งเป็นภาพพื้นหลังมือถือ</p></div></header>';
      if(!sem || !sem.schedule || !sem.schedule.length) return head+'<p class="empty">ยังไม่มีตารางสอน — เริ่มที่ <a href="#data">ข้อมูลและตั้งค่า</a></p>';
      A.ensureContext();
      if(!A.teacher(my.tid)) my.tid=ui.meId||'';
      if(!A.teacher(my.tid)) return head+'<div class="toolbar">'+A.whoButton('', 'myPick', 'ครู')+'</div><p class="empty">เลือกชื่อครูก่อน แล้วตารางจะขึ้นที่นี่</p>';
      var list=weeks(sem.meta), ch={}; A.weeksOf(A.live(), my.tid).forEach(function(w){ ch[w]=1; });
      if(list.indexOf(my.week)<0) my.week=defaultWeek(list);
      var i=list.indexOf(my.week), cur=current(), phone=my.style==='phone';
      var nPend=A.live().filter(function(e){ return e.status!=='อนุมัติแล้ว' && (e.me_id===my.tid||e.y_id===my.tid); }).length;
      document.title=fileName(cur.o);
      return head+'<section class="my-ctl no-print"><div class="toolbar">'+A.whoButton(my.tid, 'myPick', 'ครู')+
          '<div class="seg" role="group" aria-label="ช่วงเวลา">'+radio('myM','term',my.mode,'myMode','ทั้งภาคเรียน')+radio('myM','week',my.mode,'myMode','เฉพาะสัปดาห์')+'</div>'+
          '<div class="seg" role="group" aria-label="รูปแบบ">'+radio('myS','color',my.style,'myStyle','A4 สี')+radio('myS','ink',my.style,'myStyle','A4 ประหยัดหมึก')+radio('myS','phone',my.style,'myStyle','จอมือถือ')+'</div>'+
          '<span class="grow"></span>'+(phone?'<button class="btn btn-primary" data-act="myPng">'+icon('down')+'บันทึกรูป</button>':'<button class="btn btn-primary" data-act="print">'+icon('print')+'พิมพ์ / บันทึก PDF</button>')+'</div>'+
        (my.mode==='week'?'<div class="toolbar"><button class="btn" data-act="myStep" data-d="-1"'+(i<=0?' disabled':'')+'>สัปดาห์ก่อน</button><select class="sel" data-chg="myWeek" aria-label="สัปดาห์">'+
            list.map(function(w){ return '<option value="'+w+'"'+(w===my.week?' selected':'')+'>'+h(A.span(w, S.ttAddDays(w,4)))+(ch[w]?' (มีการแลก)':'')+'</option>'; }).join('')+'</select>'+
            '<button class="btn" data-act="myStep" data-d="1"'+(i>=list.length-1?' disabled':'')+'>สัปดาห์ถัดไป</button>'+
            '<label class="my-chk"><input type="checkbox" data-chg="mySim"'+(my.sim?' checked':'')+'>รวมรายการที่ยังไม่อนุมัติ'+(nPend?' ('+nPend+')':'')+'</label></div>':'')+
        (cur.m.clash?'<div class="banner bad">'+icon('warn')+'<div><b>สัปดาห์นี้มีคาบสอนซ้อนกัน</b><p>แก้ในหน้า <a href="#list">รายการ</a> ก่อนพิมพ์ไปใช้</p></div></div>':'')+
        '</section>'+(phone?'<div class="my-phone no-print"><canvas id="myCv" role="img" aria-label="ตัวอย่างภาพพื้นหลังมือถือ"></canvas></div><p class="print-only">แบบจอมือถือใช้ปุ่ม “บันทึกรูป” แทนการพิมพ์</p>':'<div class="my-wrap">'+sheetHTML(cur.m, cur.o)+'</div>');
    },
    after:function(){
      fit();
      var cv=document.getElementById('myCv'); if(!cv) return;
      var cur=current(), draw=function(){ if(cv.isConnected) drawPhone(cv, cur.m, cur.o); };
      draw();
      if(document.fonts && document.fonts.load) Promise.all([document.fonts.load('48px "TH Sarabun New"','ก1'), document.fonts.load('700 48px "TH Sarabun New"','ก1')]).then(draw, draw);
    }
  };
  // preview only: shrink the 297mm sheet to the column (print CSS puts zoom back to 1)
  function fit(){ var w=document.querySelector('.my-wrap'), s=w&&w.firstElementChild; if(!s) return; s.style.zoom=''; s.style.zoom=Math.min(1.25, w.clientWidth/(297*96/25.4)).toFixed(3); }
  window.addEventListener('resize', fit);

  A.acts.myPick=function(){ A.pickTeacher(my.tid, function(id){ my.tid=id; remember(); A.rerender(false); }, {first:ui.meId?[ui.meId]:[], title:'พิมพ์ตารางของครู'}); };
  A.acts.myStep=function(el){ my.week=S.ttAddDays(my.week, 7*+el.getAttribute('data-d')); A.rerender(); };
  A.acts.myPng=function(){
    var cv=document.getElementById('myCv'), o=current().o; if(!cv) return;
    cv.toBlob(function(b){ if(b) A.download(b, fileName(o)+'_มือถือ.png'); else A.toast('สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง',{bad:true}); }, 'image/png');
  };
  A.chgs.myMode=function(el){ my.mode=el.value; A.rerender(); };
  A.chgs.myStyle=function(el){ my.style=el.value; remember(); A.rerender(); };
  A.chgs.myWeek=function(el){ my.week=el.value; A.rerender(); };
  A.chgs.mySim=function(el){ my.sim=el.checked; A.rerender(); };
})();
