/* หน้า “จัดคาบที่ลา” — one leave round (or one ad-hoc date) at a time:
   every period of the day in a strip, and the periods that need cover as rows. */
(function(){
  'use strict';
  var A=window.APP, S=A.S, STORE=A.STORE, h=A.h, ui=A.ui, icon=A.icon;

  function firstDate(r){ return (r.days||[]).map(function(d){ return d.date; }).sort()[0]||''; }
  function lastDate(r){ var a=(r.days||[]).map(function(d){ return d.date; }).sort(); return a[a.length-1]||''; }
  A.myRounds=function(tid){
    return S.leavesOf().filter(function(r){ return r.teacherId===tid; }).sort(function(a,b){ return firstDate(a)<firstDate(b)?-1:1; });
  };
  A.roundById=function(id){ var L=S.leavesOf(); for(var i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; };
  A.roundSpan=function(r){ var a=firstDate(r), b=lastDate(r); return a?A.span(a,b):'(ว่าง)'; };
  function roundProgress(r){
    var tot=0, cov=0, by={done:0, wait:0, prop:0, todo:0};
    (r.days||[]).forEach(function(d){ if(S.holidayOn(d.date)) return; (d.periods||[]).forEach(function(p){ tot++; var e=A.entryAt(r.teacherId, d.date, p).entry;
      if(e){ cov++; by[A.ST[e.status].c]++; } else by.todo++; }); });
    return {tot:tot, cov:cov, by:by};
  }
  // the next period of a leave round that still needs somebody, after date/per and then from the start → {date, per, href}, or null
  A.nextOpen=function(round, date, per){
    var eng=A.eng(), list=[];
    if(!round || !eng || A.readOnly()) return null;
    (round.days||[]).forEach(function(d){ if(S.holidayOn(d.date)) return;
      (d.periods||[]).forEach(function(p){
        if(!A.entryAt(round.teacherId, d.date, p).entry && eng.validateSource(round.teacherId, S.weekdayThai(d.date), String(p)).valid==='VALID')
          list.push({date:d.date, per:String(p), k:d.date+'|'+p, href:'#pick/'+d.date+'/'+p}); }); });
    list.sort(function(a,b){ return a.k<b.k?-1:1; });
    return list.filter(function(x){ return date && x.k>date+'|'+per; })[0] || list[0] || null;
  };
  var SEG=[['done','อนุมัติแล้ว'],['wait','รออนุมัติ'],['prop','เสนอ'],['todo','ยังไม่มีคนแทน']];
  function segBar(pg){
    if(!pg.tot) return '<span class="segbar"></span>';
    return '<span class="segbar" title="'+h(SEG.map(function(x){ return x[1]+' '+pg.by[x[0]]; }).join(' · '))+'">'+
      SEG.map(function(x){ return pg.by[x[0]]?'<span class="sb-'+x[0]+'" style="width:'+(pg.by[x[0]]*100/pg.tot).toFixed(2)+'%"></span>':''; }).join('')+'</span>';
  }
  // first entry of the round with this status, by date and period
  function firstWith(r, st){
    return A.log().filter(function(e){ return e.status===st && e.me_id===r.teacherId && (r.days||[]).some(function(d){
      return d.date===String(e.date_absent).slice(0,10) && !S.holidayOn(d.date) && (d.periods||[]).map(String).indexOf(String(e.per_give))>=0; }); })
      .sort(function(a,b){ return a.date_absent+a.per_give<b.date_absent+b.per_give?-1:1; })[0]||null;
  }
  /* where the round stands and the ONE thing to do now. The only solid button on the page is in here.
     → {cur: 1–4 (4 = finished), text, btn:{href, icon, label}} */
  A.roundStep=function(round, pg, nx){
    var e;
    if(!pg.tot) return {cur:1, text:'ยังไม่ได้ระบุคาบที่ลา — ติ๊กคาบที่ลาในแต่ละวันด้านล่าง'};
    if(nx) return {cur:1, text:'ยังไม่มีคนแทน '+pg.by.todo+' คาบ — เลือกครูทีละคาบ', btn:{href:nx.href, icon:'search', label:'หาคนแทน '+A.dShort(nx.date)+' คาบ '+nx.per}};
    if((e=firstWith(round,'เสนอ'))) return {cur:2, text:'นำตารางไปคุยกับครู แล้วกดปุ่ม “กดเมื่อครูตกลง” ที่รายการนั้น', btn:{href:A.packetHref(e), icon:'eye', label:'เปิดตารางไปคุยกับ'+(S.isExternalSub(e)?' '+A.partnerLabel(e):A.short(e.y_name)||e.y_id)}};
    if(firstWith(round,'รออนุมัติ')) return {cur:3, text:'ส่งใบขอแลกคาบ แล้วกดปุ่ม “กดเมื่ออนุมัติแล้ว” เมื่อได้รับอนุมัติ', btn:{href:'#form/'+encodeURIComponent(round.teacherId)+'/'+encodeURIComponent(round.id), icon:'doc', label:'เปิดใบขอแลกคาบ'}};
    return {cur:4, text:pg.by.todo?'จัดครบเท่าที่แลกได้แล้ว เหลือ '+pg.by.todo+' คาบที่ยังไม่มีคนแทน':'อนุมัติครบทุกคาบแล้ว ใช้ตารางใหม่ได้เลย', btn:{href:'#timetable/'+encodeURIComponent(round.teacherId)+'/'+encodeURIComponent(round.id), icon:'table', label:'เปิดตารางของรอบนี้'}};
  };
  function stepsHTML(round, pg, nx){
    var s=A.roundStep(round, pg, nx), n=[pg.cov, pg.by.wait+pg.by.done, pg.by.done];
    return '<section class="steps" aria-label="ขั้นตอนของรอบนี้"><ol>'+['หาคนแทน','ตกลงกับครู','ขออนุมัติ'].map(function(t, i){
        var full=pg.tot && n[i]===pg.tot, on=s.cur===i+1;
        return '<li class="'+(full?'ok':'')+(on?' on':'')+'"'+(on?' aria-current="step"':'')+'><span class="step-n">'+(full?icon('check'):i+1)+'</span><b>'+t+'</b><span class="step-c">'+n[i]+'/'+pg.tot+' คาบ</span></li>'; }).join('')+'</ol>'+
      '<div class="step-now"><p><b>'+(s.cur===4?'เสร็จแล้ว':'ทำต่อ')+':</b> '+h(s.text)+'</p>'+
        (s.btn && !A.readOnly()?'<a class="btn btn-primary btn-lg" href="'+s.btn.href+'">'+icon(s.btn.icon)+h(s.btn.label)+'</a>':'')+'</div></section>';
  }
  function defaultDate(){
    var meta=(A.sem()||{}).meta||{}, d=S.todayISO();
    if(meta.startDate && d<meta.startDate) d=meta.startDate;
    if(meta.endDate && d>meta.endDate) d=meta.endDate;
    var n=0; while(!S.weekdayThai(d) && n++<3) d=S.ttAddDays(d,1);
    return d;
  }
  A.ensureContext=function(){
    if(!A.teachers().length) return;
    if(ui.meId && !A.teacher(ui.meId)) ui.meId=null;
    if(!ui.pref) ui.pref=STORE.data.settings.GIVEBACK_PREFERENCE||'อนาคต';
    if(!ui.dateProposed) ui.dateProposed=S.todayISO();
    if(ui.roundId){ var r=A.roundById(ui.roundId); if(!r || r.teacherId!==ui.meId) ui.roundId=null; }
    if(ui.meId && !ui.roundId && !ui.date){
      var rs=A.myRounds(ui.meId), t=S.todayISO();
      var up=rs.filter(function(x){ return lastDate(x)>=t; })[0] || rs[rs.length-1];
      if(up) ui.roundId=up.id; else ui.date=defaultDate();
    }
  };

  /* ---------- reminders ---------- */
  A.remindersHTML=function(){
    var sem=A.sem(), out='';
    if(!sem) return '';
    // periods of the round/date on screen are already shown below — do not repeat them
    var shown={}, rd=ui.roundId?A.roundById(ui.roundId):null;
    if(rd) (rd.days||[]).forEach(function(d){ shown[d.date]=1; }); else if(ui.date) shown[ui.date]=1;
    out+=A.auditHTML({futureOnly:true, skip:function(u){ return u.teacher_id===ui.meId && shown[u.date]; }});
    if(sem.meta && sem.meta.endDate && !A.readOnly()){
      var today=S.todayISO(), end=String(sem.meta.endDate).slice(0,10), left=Math.floor((new Date(end)-new Date(today))/86400000);
      if(today>end) out+='<div class="banner info"><div><b>ภาคเรียน '+h(sem.meta.label)+' สิ้นสุดแล้ว</b> — สำรองข้อมูล แล้วนำเข้าตารางของภาคเรียนใหม่ได้ที่ <a href="#data">ข้อมูลและตั้งค่า</a></div></div>';
      else if(left<=14) out+='<div class="banner info"><div><b>ใกล้สิ้นภาคเรียน</b> (สิ้นสุด '+h(S.formatBE(end,false))+') — อย่าลืมสำรองข้อมูลก่อนปิดเทอม</div></div>';
    }
    var appr=STORE.data.approvedSinceBackup||0, ds=S.daysSince(STORE.data.lastBackupAt);
    if(appr>0 && (ds===null || ds>30)) out+='<div class="banner info"><div>อนุมัติไปแล้ว '+appr+' รายการตั้งแต่สำรองครั้งล่าสุด — <a href="#data">สำรองข้อมูล</a>ไว้กันพลาด</div></div>';
    return out;
  };

  /* ---------- one day ---------- */
  var ticks=A.planTicks={};   // dates whose "เลือกคาบที่ลา" toggle is open (UI only)
  function dayCard(dateISO, rd){
    var eng=A.eng(), me=ui.meId, day=S.weekdayThai(dateISO), meta=(A.sem()||{}).meta||{};
    var warn=[];
    if(meta.startDate && dateISO<meta.startDate) warn.push('อยู่ก่อนวันเปิดภาคเรียน');
    if(meta.endDate && dateISO>meta.endDate) warn.push('อยู่หลังวันปิดภาคเรียน');
    if(!day) return '<article class="day-block"><div class="day-bar"><h2>'+h(S.formatBE(dateISO,false))+'</h2></div><p class="empty pad">วันนี้เป็นวันเสาร์–อาทิตย์ ไม่มีคาบสอน — เลือกวันจันทร์–ศุกร์</p></article>';
    var hol=S.holidayOn(dateISO);   // nothing to arrange; entries made before it was marked are still listed, to be cancelled
    var hasRound=!!rd, leaveSet={}; if(rd) (rd.periods||[]).forEach(function(p){ leaveSet[String(p)]=1; });
    var showTick=hasRound && (rd.mode==='บางคาบ' || !!ticks[dateISO]);
    var cells='', rows='', nLeave=0, nCov=0, nOpen=0, ro=A.readOnly();
    for(var p=1;p<=9;p++){
      var row=eng.row(me, day, String(p)), lunch=(eng.displayLunch(me, day)===p), num='<div class="pcell-top"><span class="pcell-num">'+A.pad2(p)+'</span></div>';
      if(!row){ cells+='<div class="pcell is-free">'+num+'<span class="pcell-meta">'+(lunch?'พักกลางวัน':'ว่าง')+'</span></div>'; continue; }
      if(row.is_teaching!=='TRUE'){ cells+='<div class="pcell is-nt">'+num+'<span class="pcell-meta">'+h(lunch?'พักกลางวัน':(row.room||row.subject||'กิจกรรม'))+'</span></div>'; continue; }
      var at=A.entryAt(me, dateISO, p), e=at.entry, onLeave=hasRound?!!leaveSet[p]:false;
      var v=eng.validateSource(me, day, String(p)), okSrc=(v.valid==='VALID');
      var state = e ? A.ST[e.status].c : (hasRound ? (onLeave?'todo':'stay') : 'open');
      if(hasRound && onLeave){ nLeave++; if(e) nCov++; }
      // the whole cell is the way in: an open period goes to หาคนแทน, an arranged one to ตารางไปคุย
      var href='', foot='', go=0, label='คาบ '+p+' '+(row.subject||'');
      if(e){ href=A.packetHref(e); foot=e.status; label+=' — '+A.partnerLabel(e)+' · '+e.status+' · เปิดตารางไปคุย'; }
      else if((state==='todo'||state==='open') && okSrc){ href='#pick/'+dateISO+'/'+p; foot='หาคนแทน'; go=1; label+=' — หาคนแทน'+(at.cancelled?' (เคยยกเลิกไป '+at.cancelled+' รายการ)':''); }
      else if(state==='stay') foot='สอนตามปกติ';
      else if(!okSrc) foot='แลกไม่ได้';
      cells+='<div class="pcell'+(state==='stay'?' is-stay':(state==='open'?' is-open':' st-bg-'+state))+(href?' is-clickable':'')+'">'+
        (href?'<a class="pcell-link" href="'+href+'" aria-label="'+h(label)+'"></a>':'')+
        '<div class="pcell-top"><span class="pcell-num">'+A.pad2(p)+'</span>'+(state!=='stay'&&state!=='open'?'<span class="pcell-dot"></span>':'')+'</div>'+
        '<span class="pcell-subj">'+h(row.subject||'—')+'</span><span class="pcell-meta">'+h(A.cls(row.group))+' · '+h(row.room||'—')+'</span>'+
        (e?'<span class="pcell-who" title="'+h(A.partnerLabel(e))+'">'+h(S.isExternalSub(e)?A.partnerLabel(e):A.short(e.y_name)||e.y_id)+'</span>':'')+
        (foot?'<span class="pcell-foot'+(go?' pcell-go':'')+'">'+h(foot)+'</span>':'')+
        (showTick?'<label class="pcell-tick" title="'+(onLeave?'ลาคาบนี้ — เอาติ๊กออกถ้าสอนตามปกติ':'ติ๊กถ้าลาคาบนี้')+'"><input type="checkbox" data-chg="leaveTick" data-date="'+dateISO+'" data-per="'+p+'"'+(onLeave?' checked':'')+(ro?' disabled':'')+' aria-label="ลาคาบ '+p+'"></label>':'')+
      '</div>';
      if(hasRound && !onLeave && !e) continue;          // taught as usual: nothing to arrange
      if(!e && okSrc){ nOpen++; continue; }             // its box in the strip is the way in
      if(!e && hol) continue;
      var stat, info='';
      if(e){
        stat=A.statusCtl(e);
        info = S.isSubOnly(e)
          ? '<strong>'+h(A.partnerLabel(e))+'</strong><span class="info-2">สอนแทน · ไม่รับคืน</span>'+(S.isExternalSub(e)?' '+A.note('นอกระบบ'):'')
          : '<strong>'+h(A.partnerLabel(e))+'</strong><span class="info-2">สอนคืน '+h(A.dMid(e.date_back))+' คาบ '+h(e.per_back)+'</span>';
        if(hasRound && !onLeave) info+=' '+A.note('ไม่ได้ติ๊กลาคาบนี้','warn');
      } else stat = hasRound ? A.stLabel('todo','ยังไม่มีคนแทน') : A.stLabel('none','ยังไม่ได้จัด');
      var acts;
      if(e) acts='<a class="btn btn-sm btn-ghost" href="#packet/'+encodeURIComponent(e.me_id)+'/'+encodeURIComponent(A.partnerKey(e))+'">'+icon('eye')+'ตารางไปคุย</a>'+A.editBtn(e)+A.delBtn(e);
      else acts='<span class="muted sm">'+h(v.message||'คาบนี้แลกไม่ได้')+'</span>';
      rows+='<tr class="s-'+state+'"><td class="col-per"><strong>คาบ '+A.pad2(p)+'</strong><span>'+h(row.subject||'—')+' · '+h(A.cls(row.group))+'</span></td>'+
        '<td class="col-st">'+stat+'</td><td class="col-info">'+info+'</td><td class="col-act">'+acts+'</td></tr>';
    }
    if(hol) return '<article class="day-block" id="day-'+dateISO+'"><div class="day-bar"><h2>'+h(A.dLong(dateISO))+'</h2><div class="day-meta"><span class="hol-tag">วันหยุด · '+h(hol.name)+'</span></div></div>'+
      (rows?'<p class="day-warn">'+icon('warn')+'มีรายการที่จัดไว้ในวันหยุดนี้ — ยกเลิกหรือลบได้ เพราะไม่มีการสอน</p><table class="ledger-tbl"><tbody>'+rows+'</tbody></table>'
        :'<p class="empty pad">ไม่มีการเรียนการสอน ไม่ต้องหาคนแทน — <a href="#data/hol">ดูรายการวันหยุด</a></p>')+'</article>';
    var sub;
    if(hasRound){
      var need=(rd.mode==='บางคาบ' && !(rd.periods||[]).length);
      sub = need ? A.note('ลาบางคาบ — ติ๊กคาบที่ลาที่มุมขวาบนของแต่ละช่อง','warn')
                 : '<span>ลา'+h(rd.mode)+' · มีคนแทนแล้ว <strong class="mono">'+nCov+'/'+nLeave+'</strong> คาบ</span>';
    } else sub='<span class="muted">ยังไม่ได้ระบุว่าลาคาบไหน — เลือกจัดได้ทุกคาบสอน</span>';
    var tog=(hasRound && rd.mode!=='บางคาบ')?'<button class="btn btn-sm btn-ghost'+(showTick?' is-on':'')+'" data-act="tickToggle" data-date="'+dateISO+'" aria-pressed="'+(showTick?'true':'false')+'"'+(ro?' disabled':'')+'>'+icon(showTick?'check':'edit')+(showTick?'เสร็จ':'เปลี่ยนคาบที่ลา')+'</button>':'';
    return '<article class="day-block" id="day-'+dateISO+'">'+
      '<div class="day-bar"><h2>'+h(A.dLong(dateISO))+'</h2><div class="day-meta">'+sub+tog+
        (nOpen>1?'<a class="btn btn-sm" href="#subs/'+dateISO+'">'+icon('user')+'จัดคนสอนแทนทั้งวัน</a>':'')+'</div></div>'+
      (warn.length?'<p class="day-warn">'+icon('warn')+h(warn.join(' · '))+'</p>':'')+
      '<div class="strip-section"><div class="strip-grid">'+cells+'</div></div>'+
      (rows?'<table class="ledger-tbl"><tbody>'+rows+'</tbody></table>':'<p class="empty pad">'+(nOpen?'กด “หาคนแทน” ในช่องคาบด้านบนเพื่อเลือกครู หรือบันทึกคนนอกสอนแทน':(hasRound?'วันนี้ไม่มีคาบที่ต้องหาคนแทน':'วันนี้ไม่มีคาบสอน'))+'</p>')+
    '</article>';
  }

  /* ---------- page ---------- */
  function emptyNoData(){
    return '<header class="page-head"><div><h1>เริ่มใช้งาน</h1><p>โปรแกรมนี้ยังไม่มีตารางสอนในเครื่องนี้ — ข้อมูลของโรงเรียนไม่ได้อยู่บนเว็บ ต้องนำไฟล์มาวางหนึ่งครั้ง</p></div></header>'+
      '<div class="start"><div class="start-main">'+A.intakeHTML(true)+A.oldSiteHTML()+'</div>'+
      '<div class="start-side"><div class="who-card"><h3>ครูทั่วไป</h3><p>ขอ <b>ไฟล์ข้อมูลโรงเรียน</b> จากผู้ดูแล (ทาง LINE หรือ Google Drive) แล้วลากมาวาง จบในขั้นเดียว</p></div>'+
      '<div class="who-card"><h3>ย้ายมาจากเครื่องอื่น</h3><p>ลาก <b>ไฟล์สำรองของฉัน</b> มาวาง งานเดิมทั้งหมดจะกลับมา</p></div>'+
      '<div class="who-card"><h3>ผู้ดูแล</h3><p>ลากไฟล์ Excel <b>ตารางสอน</b> และ <b>เบอร์ติดต่อ</b> มาวาง แล้วไปหน้า “ข้อมูล” เพื่อสร้างไฟล์ข้อมูลโรงเรียนแจกครูคนอื่น</p></div></div></div>';
  }
  A.pages.plan={
    render:function(){
      var sem=A.sem();
      if(!sem || !sem.schedule || !sem.schedule.length) return emptyNoData();
      A.ensureContext();
      if(!ui.meId) return '<header class="page-head"><div><h1>จัดคาบที่ลา</h1><p>เลือกรอบการลา แล้วหาคนแทนทีละคาบ — บันทึกเป็นข้อเสนอก่อน ยังไม่ใช่การอนุมัติ</p></div></header>'+
        '<div class="hero"><h2>ใครเป็นผู้ลา?</h2><p>เลือกครูหนึ่งครั้ง ระบบจะจำไว้ในเครื่องนี้ — เปลี่ยนได้ทุกเมื่อจากปุ่ม “ผู้ลา” ที่แถบด้านบน</p><div class="hero-acts"><button class="btn btn-primary" data-act="pickMe">'+icon('user')+'เลือกครู</button></div></div>';

      A.bleed=true;
      var rounds=A.myRounds(ui.meId), ro=A.readOnly(), today=S.todayISO();
      var rail='<aside class="plan-rail" data-scroll-key="planRail"><div class="rail-head"><h2>รอบการลา</h2><button class="btn btn-sm" data-act="roundNew"'+(ro?' disabled':'')+'>'+icon('plus')+'สร้างรอบ</button></div>';
      if(rounds.length) rail+='<ul class="round-list">'+rounds.map(function(r){
        var pg=roundProgress(r), past=lastDate(r)<today;
        return '<li><button class="round-item'+(r.id===ui.roundId?' on':'')+(past?' past':'')+'" data-act="roundSel" data-id="'+h(r.id)+'"'+(r.id===ui.roundId?' aria-current="true"':'')+'>'+
          '<span class="round-item-top"><span class="round-dates">'+h(A.roundSpan(r))+'</span><span class="round-ratio">'+(pg.tot?pg.cov+'/'+pg.tot+' คาบ':'ยังไม่เลือกคาบ')+'</span></span>'+
          (r.note?'<span class="round-note">'+h(r.note)+'</span>':'')+segBar(pg)+'</button></li>'; }).join('')+'</ul>';
      else rail+='<p class="rail-empty">ยังไม่มีรอบการลา สร้างรอบเพื่อระบุวันและคาบที่ลาให้ชัด แล้วติดตามได้ว่าคาบไหนยังไม่มีคนแทน (ไม่บังคับ)</p>';
      rail+='<label class="rail-footer"><span>ดูทีละวัน (ไม่สร้างรอบ)</span><input type="date" class="inp" data-chg="adhocDate" value="'+h(ui.roundId?'':(ui.date||''))+'"></label></aside>';

      var main='';
      var round=ui.roundId?A.roundById(ui.roundId):null;
      if(round){
        var pg=roundProgress(round), days=(round.days||[]).slice().sort(function(a,b){ return a.date<b.date?-1:1; }), nx=A.nextOpen(round);
        var nHol=days.filter(function(d){ return S.holidayOn(d.date); }).length;
        main+='<header class="canvas-head"><div><h1>'+h(A.roundSpan(round))+(round.note?' · '+h(round.note):'')+'</h1>'+
          '<div class="canvas-sub"><span>'+days.length+' วัน'+(nHol?' (เป็นวันหยุด '+nHol+')':'')+' · ลา '+pg.tot+' คาบ</span></div></div>'+
          '<div class="canvas-acts"><button class="btn btn-ghost" data-act="roundEdit" data-id="'+h(round.id)+'"'+(ro?' disabled':'')+'>'+icon('edit')+'แก้ไขรอบ</button>'+
          '<a class="btn btn-ghost" href="#timetable/'+encodeURIComponent(ui.meId)+'/'+encodeURIComponent(round.id)+'">'+icon('table')+'ตารางของรอบนี้</a>'+
          '<a class="btn btn-ghost" href="#form/'+encodeURIComponent(ui.meId)+'/'+encodeURIComponent(round.id)+'">'+icon('doc')+'ใบขอแลกคาบ</a></div></header>'+stepsHTML(round, pg, nx);
        main+=A.remindersHTML()+days.map(function(d){ return dayCard(d.date, d); }).join('');
      } else if(ui.date){
        var f=S.leaveRoundFor(ui.meId, ui.date);
        main+='<header class="canvas-head"><div><h1>ดูทีละวัน</h1><div class="canvas-sub"><span>วันที่นี้'+(f?'อยู่ในรอบการลา '+h(A.roundSpan(f.round)):'ยังไม่อยู่ในรอบการลาใด')+'</span></div></div>'+
          '<div class="canvas-acts">'+(f?'<button class="btn" data-act="roundSel" data-id="'+h(f.round.id)+'">เปิดรอบนี้</button>'
            :'<button class="btn btn-primary" data-act="roundNew"'+(ro?' disabled':'')+'>'+icon('plus')+'สร้างรอบการลาจากวันนี้</button>')+'</div></header>';
        main+=A.remindersHTML()+dayCard(ui.date, f?f.day:null);
      }
      return '<div class="plan-shell">'+rail+'<section class="plan-canvas">'+main+'</section></div>';
    }
  };

  /* ---------- handlers ---------- */
  A.acts.pickMe=function(){
    A.pickTeacher(ui.meId, function(id){ ui.meId=id; ui.roundId=null; ui.date=null; A.savePrefs(); A.render(); }, {title:'ใครเป็นผู้ลา?'});
  };
  // a warning about an uncovered period leads to that teacher's own page
  A.acts.findFor=function(el){ var id=el.getAttribute('data-tid'); if(ui.meId!==id){ ui.meId=id; ui.roundId=null; ui.date=null; } };
  A.acts.roundSel=function(el){ ui.roundId=el.getAttribute('data-id'); ui.date=null; A.render(); };
  A.acts.tickToggle=function(el){ var d=el.getAttribute('data-date'); ticks[d]=!ticks[d]; A.rerender(); };
  A.chgs.adhocDate=function(el){ if(!el.value) return; ui.date=el.value; ui.roundId=null; A.render(); };
  A.chgs.leaveTick=function(el){
    if(A.readOnly()){ A.rerender(); return; }
    var date=el.getAttribute('data-date'), per=el.getAttribute('data-per'), f=S.leaveRoundFor(ui.meId, date); if(!f) return;
    var set={}; (f.day.periods||[]).forEach(function(p){ set[String(p)]=1; });
    if(el.checked) set[per]=1; else delete set[per];
    S.leaveSetPeriods(ui.meId, date, Object.keys(set));
    A.rerender();
  };

  /* ---------- leave round editor ---------- */
  // the entries a round deletion would take along, so nobody loses a real arrangement unread
  function entryLines(list){
    var done=list.filter(function(e){ return e.status!=='ยกเลิก' && String(e.date_absent).slice(0,10)<S.todayISO(); }).length;
    var told=list.some(function(e){ return e.status==='รออนุมัติ' || e.status==='อนุมัติแล้ว'; });
    return '<ul class="del-list">'+list.slice().sort(function(a,b){ return a.date_absent+a.per_give<b.date_absent+b.per_give?-1:1; }).map(function(e){
        return '<li><span>'+h(A.dMid(e.date_absent))+' คาบ '+h(e.per_give)+' · '+h(A.partnerLabel(e))+'</span>'+A.chip(e.status)+'</li>'; }).join('')+'</ul>'+
      (done?'<p>มี '+done+' รายการที่วันลาผ่านไปแล้ว ถ้าเป็นการแลกจริงควรเก็บไว้</p>':'')+
      (told?'<p>ถ้าแจ้งครูหรือส่งใบขอแลกไปแล้ว ต้องแจ้งยกเลิกเอง</p>':'');
  }
  function openRoundEditor(roundId){
    if(A.readOnly()){ A.toast(S.readOnlyText(),{bad:true}); return; }
    var tid=ui.meId, existing=roundId?A.roundById(roundId):null;
    var from=existing?firstDate(existing):(ui.date||defaultDate()), to=existing?lastDate(existing):from;
    var modeOf={}, perOf={};
    if(existing) existing.days.forEach(function(d){ modeOf[d.date]=d.mode; perOf[d.date]=(d.periods||[]).slice(); });
    function dayRows(f,t){
      var ds=S.leaveDatesBetween(f,t,tid);
      if(!ds.length) return '<p class="empty">ไม่มีวันที่มีคาบสอนในช่วงนี้</p>';
      return ds.map(function(iso){
        var m=modeOf[iso]||'ทั้งวัน';
        return '<div class="lv-day"><div class="lv-date"><b>'+h(A.dLong(iso))+'</b><span class="muted">'+S.leaveTeachingCount(tid,iso)+' คาบสอน</span></div><div class="seg seg-sm">'+
          S.LEAVE_MODES.map(function(md){ return '<label><input type="radio" name="lvm_'+iso+'" value="'+md+'"'+(md===m?' checked':'')+'><span>'+md+'</span></label>'; }).join('')+'</div></div>';
      }).join('');
    }
    var d=A.dialog('<h2 class="dlg-h">'+(existing?'แก้ไขรอบการลา':'สร้างรอบการลา')+'</h2>'+
      '<p class="muted">'+h(A.tName(tid))+'</p>'+
      '<div class="row2"><label class="fld"><span>ตั้งแต่</span><input type="date" class="inp" id="lvFrom" value="'+h(from)+'"></label>'+
      '<label class="fld"><span>ถึง</span><input type="date" class="inp" id="lvTo" value="'+h(to)+'"></label></div>'+
      '<div id="lvDays" class="lv-days">'+dayRows(from,to)+'</div>'+
      '<label class="fld"><span>หมายเหตุ (ไม่บังคับ)</span><input class="inp" id="lvNote" value="'+h(existing?(existing.note||''):'')+'" placeholder="เช่น ไปราชการ"></label>'+
      '<p class="hint">เลือก “บางคาบ” แล้วไปติ๊กคาบที่ลาในหน้าแผน · เสาร์–อาทิตย์ วันหยุด และวันที่ไม่มีคาบสอนถูกข้ามให้</p>'+
      '<p class="err" id="lvMsg" hidden></p>'+
      '<div class="dlg-acts">'+(existing?'<button class="btn btn-danger-ghost" id="lvDel">ลบรอบนี้</button>':'')+
      '<span class="grow"></span><button class="btn" data-act="dlgClose">ยกเลิก</button><button class="btn btn-primary" id="lvSave">บันทึกรอบการลา</button></div>');
    function g(id){ return d.querySelector('#'+id); }
    function refresh(){
      d.querySelectorAll('input[type=radio]:checked').forEach(function(r){ modeOf[r.name.slice(4)]=r.value; });
      if(g('lvTo').value<g('lvFrom').value) g('lvTo').value=g('lvFrom').value;
      g('lvDays').innerHTML=dayRows(g('lvFrom').value, g('lvTo').value);
      A.beEcho(d);
    }
    g('lvFrom').onchange=refresh; g('lvTo').onchange=refresh;
    if(existing) g('lvDel').onclick=function(){
      A.closeDialog();
      var list=A.entriesOn(tid, existing.days.map(function(x){ return x.date; })), n=list.length;
      A.ask(n?{title:'ลบรอบการลานี้?', body:'<p>รอบนี้มีรายการแลกคาบ '+n+' รายการ จะลบไปด้วยหรือไม่</p>'+entryLines(list),
          ok:'ลบรอบและ '+n+' รายการ', alt:'ลบเฉพาะรอบ', danger:true}
        :{title:'ลบรอบการลานี้?', body:'<p>รอบนี้ยังไม่มีรายการแลกคาบ</p>', ok:'ลบรอบ', danger:true}).then(function(y){
        if(!y) return;
        var gone=y===true?list.map(function(e){ return e.id; }):[], r=A.removeEntries(gone, existing.id);
        if(!r.ok){ A.toast(r.error,{bad:true}); A.rerender(); return; }
        ui.roundId=null; ui.date=null; A.render();
        A.toastRemoved('ลบรอบการลา'+(gone.length?'และรายการแลกคาบ '+gone.length+' รายการ':'')+'แล้ว', r, function(){ ui.meId=tid; ui.roundId=existing.id; ui.date=null; });
      });
    };
    g('lvSave').onclick=function(){
      var f=g('lvFrom').value, t=g('lvTo').value, ds=S.leaveDatesBetween(f,t,tid), days=[], msg=g('lvMsg');
      if(!ds.length){ msg.hidden=false; msg.textContent='ไม่มีวันที่มีคาบสอนในช่วงนี้'; return; }
      ds.forEach(function(iso){
        var picked=d.querySelector('input[name="lvm_'+iso+'"]:checked'), md=picked?picked.value:(modeOf[iso]||'ทั้งวัน');
        days.push({date:iso, mode:md, periods:(md==='บางคาบ' && perOf[iso]) ? perOf[iso] : S.leavePresetPeriods(tid,iso,md)});
      });
      var left=existing?existing.days.map(function(x){ return x.date; }).filter(function(x){ return ds.indexOf(x)<0; }):[];
      var r=S.leaveSaveRound(tid, g('lvNote').value, days, existing?existing.id:null);
      if(!r.ok){ msg.hidden=false; msg.textContent=r.error; return; }
      ui.roundId=r.id; ui.date=null; A.closeDialog(); A.render();
      // days taken out of the round: their entries would be left behind with no page of their own
      var list=A.entriesOn(tid, left); if(!list.length) return;
      A.ask({title:'ลบรายการของวันที่เอาออกด้วยไหม?', body:'<p>วันที่เอาออกจากรอบมีรายการแลกคาบ '+list.length+' รายการ</p>'+entryLines(list),
        ok:'ลบ '+list.length+' รายการ', cancel:'เก็บไว้', danger:true}).then(function(y){
        if(!y) return;
        var x=A.removeEntries(list.map(function(e){ return e.id; }));
        if(!x.ok) A.toast(x.error,{bad:true}); else A.toastRemoved('ลบรายการแลกคาบ '+list.length+' รายการแล้ว', x);
        A.rerender();
      });
    };
  }
  A.acts.roundNew=function(){ if(!ui.meId){ A.acts.pickMe(); return; } openRoundEditor(null); };
  A.acts.roundEdit=function(el){ openRoundEditor(el.getAttribute('data-id')); };

  /* ---------- off-roster substitute (F13) ---------- */
  function extNames(){ var seen={}, out=[]; A.log().forEach(function(e){ if(e.y_id==='' && e.y_name && !seen[e.y_name]){ seen[e.y_name]=1; out.push(e.y_name); } }); return out.sort(); }
  function rosterMatch(name){
    var n=S._s(name).toLowerCase(); if(!n) return null; var L=A.teachers();
    for(var i=0;i<L.length;i++){ var tn=S._s(L[i].name).toLowerCase(); if(tn===n || (n.length>=6 && tn.indexOf(n)>=0)) return L[i]; }
    return null;
  }
  A.openExternal=function(dateISO, per){
    if(A.readOnly()){ A.toast(S.readOnlyText(),{bad:true}); return; }
    var eng=A.eng(), day=S.weekdayThai(dateISO), v=eng.validateSource(ui.meId, day, String(per));
    if(v.valid!=='VALID'){ A.toast(v.message||'คาบนี้แลกไม่ได้',{bad:true}); return; }
    var src=v.source, old=A.entryAt(ui.meId, dateISO, per).entry;   // old = editing what is saved for this period
    if(old && !A.canEdit(old)){ A.toast('รายการนี้ผ่านไปแล้ว แก้ไขไม่ได้',{bad:true}); return; }
    var ext=old && S.isExternalSub(old) ? old : {};
    var d=A.dialog('<h2 class="dlg-h">'+(ext.y_name?'แก้ชื่อหรือหมายเหตุคนนอก':(old?'เปลี่ยนเป็นคนนอกสอนแทน':'ให้คนนอกสอนแทน'))+'</h2>'+
      '<p class="slotline">'+h(A.dLong(dateISO))+' · คาบ '+h(per)+' · '+h(src.subject||'')+' '+h(A.cls(src.group))+(src.room?' · ห้อง '+h(src.room):'')+'</p>'+
      '<label class="fld"><span>ชื่อผู้สอนแทน</span><input class="inp" id="extName" list="extNames" autocomplete="off" placeholder="เช่น นายสมชาย ใจดี" value="'+h(ext.y_name||'')+'" autofocus></label>'+
      '<datalist id="extNames">'+extNames().map(function(n){ return '<option value="'+h(n)+'">'; }).join('')+'</datalist>'+
      '<p class="hint" id="extHint" hidden></p>'+
      '<label class="fld"><span>หมายเหตุ (ไม่บังคับ)</span><input class="inp" id="extNote" autocomplete="off" placeholder="เช่น นักศึกษาฝึกสอน" value="'+h(ext.y_note||'')+'"></label>'+
      '<p class="hint">ผู้สอนแทนนอกระบบไม่มีตารางสอนในโปรแกรม จึงตรวจเวลาซ้อนให้ไม่ได้</p>'+
      '<p class="err" id="extMsg" hidden></p>'+
      '<div class="dlg-acts"><button class="btn" data-act="dlgClose">ยกเลิก</button><button class="btn btn-primary" id="extSave">'+(old?'บันทึกการแก้ไข':'บันทึกเป็นข้อเสนอ')+'</button></div>');
    var nameEl=d.querySelector('#extName'), hint=d.querySelector('#extHint'), msg=d.querySelector('#extMsg');
    nameEl.oninput=function(){
      var t=rosterMatch(nameEl.value); hint.hidden=!t;
      if(t) hint.innerHTML='ชื่อนี้ตรงกับ <b>'+h(t.name)+'</b> ซึ่งอยู่ในระบบ — <a href="#pick/'+dateISO+'/'+per+'/sub" data-act="dlgClose">เลือกจากรายชื่อครูแทน</a> เพื่อให้โปรแกรมตรวจเวลาซ้อนได้';
    };
    d.querySelector('#extSave').onclick=function(){
      var nm=S._s(nameEl.value);
      if(!nm){ msg.hidden=false; msg.textContent='กรุณากรอกชื่อผู้สอนแทน'; nameEl.focus(); return; }
      var note=S._s(d.querySelector('#extNote').value);
      if(ext.y_name===nm && (ext.y_note||'')===note){ A.closeDialog(); return; }   // nothing changed: keep its status
      var r=A.saveProposal({
        id:'log_'+Date.now()+'_x', created_at:new Date().toISOString(), date_proposed:ui.dateProposed||'', status:'เสนอ',
        me_id:ui.meId, me_name:A.tName(ui.meId), day_give:day, per_give:String(per),
        subject_give:src.subject||'', group_give:src.group||'', room_give:src.room||'', date_absent:dateISO,
        kind:'สอนแทน', y_id:'', y_name:nm, y_note:note, y_phone:'',
        day_back:'', per_back:'', y_sub:'', y_room:'', room_back:'', date_back:'', week_offset:null,
        score:null, impact_tag:'ผู้สอนแทนนอกระบบ', warnings:[] }, old?old.id:null, true);
      if(!r.ok){ msg.hidden=false; msg.textContent=r.error; return; }
      A.closeDialog();
      if(A.route.name==='pick') A.leavePick(!!old, null, dateISO); else A.rerender();
    };
  };
  A.acts.extOpen=function(el){ A.openExternal(el.getAttribute('data-date'), el.getAttribute('data-per')); };
})();
