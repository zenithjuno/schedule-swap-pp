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

  /* ───────── phone wallpaper (1170 × 2532): days down, periods across, like the A4 sheet ─────────
     The dark ground runs to every edge so the phone's white clock and battery stay readable. The top third
     is left clear for the clock, the bottom for the lock-screen buttons, and nothing sits within 54px of the
     sides, so a taller (9:21) or shorter (9:16) screen can crop the picture without cutting the table. */
  var SHORT=[[/^คุณธรรม/,'คุณธรรม\nจริยธรรม'],[/สาธารณประโยชน์/,'สาธารณ\nประโยชน์'],[/^ประชุม/,'ประชุม'],[/^ชุมนุม/,'ชุมนุม'],[/^ลูกเสือ/,'ลูกเสือ'],[/ทักษะชีวิต/,'ทักษะ\nชีวิต'],[/^ปฏิบัติ/,'ปฏิบัติ\nหน้าที่']];
  function fold(t, max){   // break long Thai text between words, a few letters per line
    if(!(window.Intl && Intl.Segmenter)) return [t];
    var out=['']; Array.from(new Intl.Segmenter('th',{granularity:'word'}).segment(t)).forEach(function(s){
      if(out[out.length-1] && (out[out.length-1]+s.segment).length>8 && s.segment.trim()) out.push(''); out[out.length-1]+=s.segment; });
    out=out.map(function(s){ return s.trim(); }); return out.length>max?out.slice(0,max-1).concat(out[max-1]+'…'):out;
  }
  function shortAct(n){ for(var i=0;i<SHORT.length;i++) if(SHORT[i][0].test(n)) return SHORT[i][1].split('\n'); return fold(n,4); }
  // rooms are numbers; a named place (a field, a building) goes without "ห้อง" and may take two lines
  function phoneRoom(r, wide){ return !r?[]:/\d/.test(r)?['ห้อง '+r]:wide?[r]:fold(r,2); }
  // one class per line; a whole grade together ("5 รวม 14 ห้อง") → ม.5 / 14 ห้อง
  function phoneClass(g){ var t=classText(g), r=/^(.+) รวม (\d+ ห้อง)$/.exec(t); return r?['ม.'+r[1], r[2]]:t.split(', '); }
  function drawPhone(cv, m, o){
    cv.width=1170; cv.height=2532; var c=cv.getContext('2d'), F='"TH Sarabun New","Thonburi",sans-serif', INK='#ffffff', SOFT='#c3cfdd', LINE='#7f91a8';
    function rect(x,y,w,hh,fill,stroke,dash,r){ c.beginPath(); if(c.roundRect) c.roundRect(x,y,w,hh,r||14); else c.rect(x,y,w,hh);
      if(fill){ c.fillStyle=fill; c.fill(); } if(stroke){ c.lineWidth=dash===undefined?3:6; c.strokeStyle=stroke; c.setLineDash(dash?[16,11]:[]); c.stroke(); c.setLineDash([]); } }
    function font(sz,bold){ c.font=(bold?'700 ':'400 ')+sz+'px '+F; }
    function text(t,x,y,sz,col,al,bold){ font(sz,bold); c.fillStyle=col; c.textAlign=al||'center'; c.textBaseline='alphabetic'; c.fillText(t,x,y); }
    // lines = [[text, size, colour, bold]], centred both ways in the box; each line shrinks only as far as its width needs
    function stack(lines,x,y,w,hh,pad){
      var a=lines.filter(function(l){ return l[0]; }).map(function(l){ var sz=l[1]; font(sz,l[3]); while(sz>20 && c.measureText(l[0]).width>w-(pad||16)){ sz-=1; font(sz,l[3]); } return [l[0],sz,l[2],l[3]]; });
      var tot=a.reduce(function(s,l){ return s+l[1]; },0), lead=Math.min(1.1, (hh-20)/tot), yy=y+(hh-tot*lead)/2;
      a.forEach(function(l){ text(l[0], x+w/2, yy+l[1]*(.24+lead/2), l[1], l[2], 'center', l[3]); yy+=l[1]*lead; });
    }
    c.fillStyle='#101c2c'; c.fillRect(0,0,1170,2532);
    var L=54, R=1116, DAY=86, GAP=7, LW=48, TOP=968, H=230, cols=[], x=L+DAY+GAP, p;
    // always periods 1–9; the shared lunch and an unused 9th only get a narrow column
    var slim=function(p){ return p===m.lunch || p>m.last; }, ns=(m.lunch?1:0)+(9-m.last);
    var W=(R-x-8*GAP-ns*LW)/(9-ns);
    for(p=1;p<=9;p++){ var w=slim(p)?LW:W; cols[p]=[x,w]; x+=w+GAP; }
    if(o.week) text('สัปดาห์ '+A.span(o.week, S.ttAddDays(o.week,4)), L, TOP-138, 54, INK, 'left', true);
    if(m.draft) text('ร่าง ยังไม่อนุมัติครบ', R, TOP-138, 46, '#f7c98a', 'right', true);
    for(p=1;p<=9;p++){
      var mx=cols[p][0]+cols[p][1]/2; text(String(p), mx, TOP-62, 58, INK, 'center', true); text(BELL[p].split('–')[0], mx, TOP-18, slim(p)?38:44, SOFT, 'center');
    }
    m.days.forEach(function(d,i){
      var y=TOP+i*(H+GAP), dt=d.date?A.dShort(d.date).replace(/^\S+\s+/,''):'';
      stack([[{'จันทร์':'จ.','อังคาร':'อ.','พุธ':'พ.','พฤหัสฯ':'พฤ.','ศุกร์':'ศ.'}[d.name],70,INK,true],[dt,42,SOFT]], L, y, DAY, H, 1);
      if(d.holiday){ rect(cols[1][0]+2,y+2,R-cols[1][0]-4,H-4,'',LINE); stack([['วันหยุด',64,INK,true],[d.holiday,50,SOFT]], cols[1][0], y, R-cols[1][0], H); return; }
      d.cells.forEach(function(q){
        var e=cols[q.p+q.n-1], X=cols[q.p][0], w=e[0]+e[1]-X;
        if(q.type==='free'){ rect(X,y,w,H,'#1a2a3e'); return; }
        if(q.type==='lunch'){ stack([['พัก',46,SOFT]], X,y,w,H); return; }
        if(q.type==='clash'){ rect(X+3,y+3,w-6,H-6,'','#ff8f7a',false); stack([['สอน',50,'#ff8f7a',true],['ซ้อน',50,'#ff8f7a',true]], X,y,w,H,26); return; }
        if(q.type==='act'){ rect(X+2,y+2,w-4,H-4,'',LINE); stack((q.n>1?[q.name]:shortAct(q.name)).map(function(t){ return [t,50,INK,true]; }), X,y,w,H,20); return; }
        var cl=phoneClass(q.lesson.group), big=cl.length>1?60:84;
        if(q.type==='out'){ rect(X+3,y+3,w-6,H-6,'',LINE,true); stack(cl.map(function(t){ return [t,60,'#a3b2c5']; }).concat([[q.flag==='ย้ายออก'?'ย้ายออก':'มีคนแทน',46,INK,true]]), X,y,w,H,26); return; }
        var k=colorOf(m, q.lesson.group); rect(X,y,w,H,k[0]);
        if(q.type==='in') rect(X+4,y+4,w-8,H-8,'',k[1],q.draft);
        stack(cl.map(function(t){ return [t,big,k[1],true]; }).concat([[q.type==='in'?q.flag:courseType(q.lesson.subject)||q.lesson.subject,48,k[1],q.type==='in']].concat(phoneRoom(q.lesson.room, q.n>1).map(function(t){ return [t,46,k[1]]; }))), X,y,w,H,q.type==='in'?26:10);
      });
    });
    for(p=m.last+1;p<=9;p++) for(var i=0;i<5;i++) if(!m.days[i].holiday) rect(cols[p][0],TOP+i*(H+GAP),LW,H,'#1a2a3e');
    if(m.lunch){ var lx=cols[m.lunch][0], all=5*H+4*GAP; rect(lx,TOP,LW,all,'#1a2a3e'); c.save(); c.translate(lx+LW/2, TOP+all/2); c.rotate(Math.PI/2); text('พักกลางวัน', 0, 12, 44, SOFT); c.restore(); }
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
  var TOUCH=!!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  function canShare(){ try{ return !!(navigator.share && navigator.canShare && navigator.canShare({files:[new File(['x'],'x.png',{type:'image/png'})]})); }catch(_){ return false; } }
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
          '<span class="grow"></span>'+(phone?(canShare()?'<button class="btn" data-act="myPng">'+icon('down')+'บันทึกไฟล์รูป</button><button class="btn btn-primary" data-act="myShare">'+(TOUCH?'บันทึกหรือแชร์รูป':'ส่งเข้ามือถือ')+'</button>':'<button class="btn btn-primary" data-act="myPng">'+icon('down')+'บันทึกรูป</button>'):'<button class="btn btn-primary" data-act="print">'+icon('print')+'พิมพ์ / บันทึก PDF</button>')+'</div>'+
        (my.mode==='week'?'<div class="toolbar"><button class="btn" data-act="myStep" data-d="-1"'+(i<=0?' disabled':'')+'>สัปดาห์ก่อน</button><select class="sel" data-chg="myWeek" aria-label="สัปดาห์">'+
            list.map(function(w){ return '<option value="'+w+'"'+(w===my.week?' selected':'')+'>'+h(A.span(w, S.ttAddDays(w,4)))+(ch[w]?' (มีการแลก)':'')+'</option>'; }).join('')+'</select>'+
            '<button class="btn" data-act="myStep" data-d="1"'+(i>=list.length-1?' disabled':'')+'>สัปดาห์ถัดไป</button>'+
            '<label class="my-chk"><input type="checkbox" data-chg="mySim"'+(my.sim?' checked':'')+'>รวมรายการที่ยังไม่อนุมัติ'+(nPend?' ('+nPend+')':'')+'</label></div>':'')+
        (cur.m.clash?'<div class="banner bad">'+icon('warn')+'<div><b>สัปดาห์นี้มีคาบสอนซ้อนกัน</b><p>แก้ในหน้า <a href="#list">รายการ</a> ก่อนพิมพ์ไปใช้</p></div></div>':'')+
        '</section>'+(phone?'<div class="my-phone no-print"><img id="myImg" width="1170" height="2532" alt="ภาพพื้นหลังมือถือ ตารางสอน"><div class="my-how"><h2>ตั้งเป็นพื้นหลัง</h2><ol>'+(TOUCH?'<li>แตะ <b>บันทึกหรือแชร์รูป</b> แล้วเลือกบันทึกรูปภาพ หรือแตะรูปค้างไว้แล้วบันทึก</li>':canShare()?'<li>กด <b>ส่งเข้ามือถือ</b> แล้วเลือก AirDrop หรือแอปที่ใช้ส่งรูป</li>':'<li>กด <b>บันทึกรูป</b> แล้วส่งไฟล์เข้ามือถือ</li>')+'<li>เปิดรูปในแอปรูปภาพของมือถือ แล้วเลือกใช้เป็นภาพพื้นหลังหน้าจอล็อก</li><li>ถ้ามีขอบว่าง ให้ถ่างรูปจนเต็มจอ ตารางเว้นที่ให้นาฬิกาไว้แล้ว</li></ol><p>ใช้ไฟล์รูปจากปุ่มนี้ ไม่ต้องแคปหน้าจอ เพราะจะติดขอบขาวของหน้าเว็บไปด้วย</p></div></div><p class="print-only">แบบจอมือถือใช้ปุ่มบันทึกรูปแทนการพิมพ์</p>':'<div class="my-wrap">'+sheetHTML(cur.m, cur.o)+'</div>');
    },
    after:function(){
      fit();
      var img=document.getElementById('myImg'); if(!img) return;
      // an <img>, not a canvas: a phone can press and hold it to save; the blob is ready before the click, as sharing needs
      var cur=current(), draw=function(){ if(!img.isConnected) return; var cv=document.createElement('canvas'); drawPhone(cv, cur.m, cur.o); img.src=cv.toDataURL('image/png');
        cv.toBlob(function(b){ if(img.isConnected) my.file=b?{blob:b, name:fileName(cur.o)+'_มือถือ.png'}:null; }, 'image/png'); };
      my.file=null; draw();
      if(document.fonts && document.fonts.load) Promise.all([document.fonts.load('48px "TH Sarabun New"','ก1'), document.fonts.load('700 48px "TH Sarabun New"','ก1')]).then(draw, draw);
    }
  };
  // preview only: shrink the 297mm sheet to the column (print CSS puts zoom back to 1)
  function fit(){ var w=document.querySelector('.my-wrap'), s=w&&w.firstElementChild; if(!s) return; s.style.zoom=''; s.style.zoom=Math.min(1.25, w.clientWidth/(297*96/25.4)).toFixed(3); }
  window.addEventListener('resize', fit);

  A.acts.myPick=function(){ A.pickTeacher(my.tid, function(id){ my.tid=id; remember(); A.rerender(false); }, {first:ui.meId?[ui.meId]:[], title:'พิมพ์ตารางของครู'}); };
  A.acts.myStep=function(el){ my.week=S.ttAddDays(my.week, 7*+el.getAttribute('data-d')); A.rerender(); };
  function ready(){ if(!my.file) A.toast('รูปยังไม่พร้อม ลองกดอีกครั้ง',{bad:true}); return my.file; }
  A.acts.myPng=function(){ var f=ready(); if(f) A.download(f.blob, f.name); };
  A.acts.myShare=function(){
    var f=ready(); if(!f) return;
    navigator.share({files:[new File([f.blob], f.name, {type:'image/png'})]}).catch(function(e){ if(e && e.name!=='AbortError') A.toast('เปิดหน้าส่งรูปไม่ได้ ใช้ปุ่มบันทึกไฟล์รูปแทน',{bad:true}); });
  };
  A.chgs.myMode=function(el){ my.mode=el.value; A.rerender(); };
  A.chgs.myStyle=function(el){ my.style=el.value; remember(); A.rerender(); };
  A.chgs.myWeek=function(el){ my.week=el.value; A.rerender(); };
  A.chgs.mySim=function(el){ my.sim=el.checked; A.rerender(); };
})();
