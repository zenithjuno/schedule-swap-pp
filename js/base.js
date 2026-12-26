/* Preview UI — shared foundation: state, router, small components, and the
   domain helpers every page uses (names, dates, entries, timetable renderer).
   All scheduling logic lives in core.js (generated from the stable app). */
(function(){
  'use strict';
  var S=window.SWAP, STORE=S.STORE;
  var A=window.APP={S:S, STORE:STORE, pages:{}, acts:{}, chgs:{}, inps:{}};
  var h=A.h=S.esc;

  /* ───────── icons ───────── */
  var ICONS={
    plan:'M7 3v3M17 3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z',
    list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    table:'M4 5h16v14H4zM4 10h16M4 15h16M9 5v14M15 5v14',
    doc:'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
    data:'M4 7h10M18 7h2M4 17h4M12 17h8M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0zM8 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z',
    search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
    print:'M7 8V4h10v4M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z',
    phone:'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
    back:'M15 5l-7 7 7 7', plus:'M12 5v14M5 12h14', x:'M6 6l12 12M18 6L6 18',
    warn:'M12 4l9 16H3zM12 10v4M12 17h.01', swap:'M7 7h11l-3-3M17 17H6l3 3',
    user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', check:'M5 12l5 5 9-10',
    copy:'M9 9h10v11H9zM5 15V4h10', edit:'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', chev:'M9 6l6 6-6 6', chevDown:'M6 9l6 6 6-6',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    down:'M12 4v12M6 11l6 6 6-6M5 20h14', up:'M12 20V8M6 13l6-6 6 6M5 4h14', trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'
  };
  var icon=A.icon=function(n){ return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+(ICONS[n]||'')+'"/></svg>'; };

  /* ───────── state ───────── */
  var ui=A.ui={ meId:null, roundId:null, date:null, pref:null, dateProposed:null };
  function loadPrefs(){ try{ var p=JSON.parse(localStorage.getItem('swap_preview_ui')||'{}'); if(p.meId) ui.meId=p.meId; }catch(_){} }
  A.savePrefs=function(){ try{ localStorage.setItem('swap_preview_ui', JSON.stringify({meId:ui.meId})); }catch(_){} };
  loadPrefs();

  A.sem=function(){ return STORE.activeSemester(); };
  A.log=function(){ var s=A.sem(); if(!s) return []; if(!s.log) s.log=[]; return s.log; };
  A.readOnly=function(){ return S.isReadOnly(); };
  var _eng=null,_engSem=null,_teachers=null;
  A.invalidate=function(){ _eng=null; _engSem=null; _teachers=null; };
  A.eng=function(){
    var s=A.sem(); if(!s||!s.schedule) return null;
    if(_eng && _engSem===s && _eng.log===(s.log||(s.log=[]))) return _eng;
    _engSem=s; _eng=new S.Engine(s.schedule, STORE.data.settings, s.log||(s.log=[])); return _eng;
  };
  A.teachers=function(){
    var s=A.sem(); if(!s) return [];
    if(_teachers && _teachers.sem===s) return _teachers.list;
    var list=S.teacherList(), map=Object.create(null);
    list.forEach(function(t){ map[t.id]=t; });
    _teachers={sem:s, list:list, map:map}; return list;
  };
  A.teacher=function(id){ A.teachers(); return (_teachers&&_teachers.map[id])||null; };
  A.tName=function(id){ var t=A.teacher(id); return t?t.name:(id||''); };

  /* ───────── formatting ───────── */
  var DAB={'จันทร์':'จ.','อังคาร':'อ.','พุธ':'พ.','พฤหัสฯ':'พฤ.','ศุกร์':'ศ.'};
  A.short=function(name){ var n=S.stripTitle(name||''); return n?('ครู'+n):''; };
  A.cls=function(g){ return S.groupToClass(g)||'—'; };
  function dayOf(iso){ return S.weekdayThai(String(iso).slice(0,10)); }
  A.dayOf=dayOf;
  A.dShort=function(iso){ if(!iso) return '—'; iso=String(iso).slice(0,10); var b=S._bd(iso), d=dayOf(iso);
    return (d?DAB[d]+' ':'')+b.d+' '+S.TH_MON[b.m-1]; };
  A.dMid=function(iso){ if(!iso) return '—'; iso=String(iso).slice(0,10); return A.dShort(iso)+' '+String(S._bd(iso).y).slice(-2); };
  A.dLong=function(iso){ if(!iso) return '—'; iso=String(iso).slice(0,10); var d=dayOf(iso);
    return (d?'วัน'+d+' ':'')+S.formatBE(iso,false); };
  A.span=function(a,b){ if(a===b) return S.formatBE(a,false);
    var x=S._bd(a), y=S._bd(b);
    if(x.y===y.y && x.m===y.m) return x.d+'–'+y.d+' '+S.TH_MON[y.m-1]+' '+y.y;
    return x.d+' '+S.TH_MON[x.m-1]+' – '+S.formatBE(b,false); };
  A.phoneLink=function(ph){ if(!ph) return '<span class="muted">ไม่มีเบอร์ติดต่อ</span>';
    return '<a class="tel" href="tel:'+h(String(ph).replace(/[^0-9+]/g,''))+'">'+icon('phone')+h(S.displayPhone(ph))+'</a>'; };

  var ST={'เสนอ':{c:'prop',t:'เสนอ',d:'กำลังคุยกับครูปลายทาง'},'รออนุมัติ':{c:'wait',t:'รออนุมัติ',d:'ตกลงกันแล้ว รอผู้บริหารอนุมัติ'},
          'อนุมัติแล้ว':{c:'done',t:'อนุมัติแล้ว',d:'มีผลในตารางสอนจริง'},'ยกเลิก':{c:'cancel',t:'ยกเลิก',d:'ไม่จองคาบอีกต่อไป'}};
  A.ST=ST; A.STATUSES=['เสนอ','รออนุมัติ','อนุมัติแล้ว','ยกเลิก'];
  // status = a 7px geometric dot + coloured label (no pills); A.chip keeps its old name for callers
  A.chip=function(st, extra){ var m=ST[st]||{c:'none',t:st}; return '<span class="st st-'+m.c+'">'+h(m.t)+(extra?' '+extra:'')+'</span>'; };
  A.stLabel=function(c, text){ return '<span class="st st-'+c+'">'+h(text)+'</span>'; };
  // inline semantic notes (replace tag soup): lv = warn | ok | info | bad | '' ; items = [{t, lv}]
  A.notes=function(items, empty){
    if(!items.length) return empty==null?'<span class="muted">—</span>':empty;
    return '<span class="note-list">'+items.map(function(x){ return '<span class="note-item'+(x.lv?' '+x.lv:'')+'">'+h(x.t)+'</span>'; }).join('')+'</span>'; };
  A.note=function(t, lv){ return '<span class="note-item'+(lv?' '+lv:'')+'">'+h(t)+'</span>'; };
  // capacity micro-bar: periods taught that day before → after; cells past the overload threshold turn amber
  A.capBars=function(before, after, extra){
    var OT=+STORE.data.settings.DAY_OVERLOAD_THRESHOLD||5, n=Math.max(5, OT, after), bars='';
    for(var i=1;i<=n;i++) bars+='<i class="'+(i<=before?'fill':(i<=after?(i>OT?'over':'add'):''))+'"></i>';
    return '<span class="cap-cell"><span class="cap-val">'+before+' → <strong class="'+(after>OT?'over':'')+'">'+after+'</strong> คาบ</span>'+
      '<span class="cap-bars" aria-hidden="true">'+bars+'</span>'+(extra?'<span class="cap-x">'+h(extra)+'</span>':'')+'</span>'; };
  A.pad2=function(n){ n=String(n); return n.length<2?'0'+n:n; };
  A.statusSelect=function(e){
    return '<select class="sel st-sel st-'+(ST[e.status]||{}).c+'" data-chg="setStatus" data-id="'+h(e.id)+'" aria-label="สถานะ"'+(A.readOnly()?' disabled':'')+'>'+
      A.STATUSES.map(function(s){ return '<option value="'+s+'"'+(s===e.status?' selected':'')+'>'+s+'</option>'; }).join('')+'</select>';
  };

  // the usual next step of an entry as one button beside its status; the list still allows any change
  var NEXT={'เสนอ':['รออนุมัติ','กดเมื่อครูตกลง'], 'รออนุมัติ':['อนุมัติแล้ว','กดเมื่ออนุมัติแล้ว']};
  A.nextBtn=function(e){ var n=NEXT[e.status]; return n && !A.readOnly()?'<button class="btn btn-sm" data-act="nextStatus" data-id="'+h(e.id)+'" title="เปลี่ยนสถานะเป็น “'+n[0]+'”">'+n[1]+'</button>':''; };
  A.statusCtl=function(e){ return '<span class="st-ctl">'+A.statusSelect(e)+A.nextBtn(e)+'</span>'; };

  /* ───────── entries ───────── */
  A.live=function(){ return A.log().filter(function(e){ return e && e.status!=='ยกเลิก'; }); };
  A.entryAt=function(me, dateISO, per){
    var log=A.log(), d=String(dateISO).slice(0,10), best=null, cancelled=0;
    for(var i=0;i<log.length;i++){ var e=log[i];
      if(e.me_id===me && String(e.date_absent).slice(0,10)===d && String(e.per_give)===String(per)){
        if(e.status==='ยกเลิก') cancelled++; else best=e; } }
    return {entry:best, cancelled:cancelled};
  };
  // the partner key used in routes: teacher id, or "~name" for an off-roster substitute
  A.partnerKey=function(e){ return e.y_id ? e.y_id : '~'+(e.y_name||''); };
  A.packetHref=function(e){ return '#packet/'+encodeURIComponent(e.me_id)+'/'+encodeURIComponent(A.partnerKey(e)); };
  A.delBtn=function(e){ return A.canDelete(e)?'<button class="btn btn-sm btn-ghost" data-act="delEntry" data-id="'+h(e.id)+'" title="ลบรายการ" aria-label="ลบรายการ">'+icon('trash')+'</button>':''; };
  A.editBtn=function(e){ return A.canEdit(e)?'<button class="btn btn-sm btn-ghost" data-act="editEntry" data-id="'+h(e.id)+'" title="เปลี่ยนครู วันสอนคืน หรือแบบการแลก">'+icon('edit')+'แก้ไข</button>':''; };
  A.partnerLabel=function(e){ return e.y_name||e.y_id||'—'; };

  // plain-Thai sentences describing what one entry changes (time swap: each
  // teacher keeps their own subject and room — BLUEPRINT stage 20)
  A.entryLines=function(e){
    var me=A.short(e.me_name)||e.me_id, y=S.isExternalSub(e)?(e.y_name||'ผู้สอนแทน'):(A.short(e.y_name)||e.y_id), c=A.cls(e.group_give), out=[];
    if(S.isSubOnly(e)){
      out.push({date:e.date_absent, per:e.per_give, who:y,
        text:y+' สอนแทน '+(e.subject_give||'')+' '+c+(e.room_give?' ห้อง '+e.room_give:''), sub:'คาบของ'+me+' · ไม่มีการสอนคืน'+(S.isExternalSub(e)?' · ผู้สอนแทนนอกระบบ':'')});
      return out;
    }
    var yr=e.y_room||e.room_back||'';
    out.push({date:e.date_absent, per:e.per_give, who:y,
      text:y+' เข้าสอน '+(e.y_sub||'วิชาของตน')+' '+c+(yr?' ห้อง '+yr:''), sub:'ใช้เวลาคาบ '+(e.subject_give||'')+' ของ'+me});
    out.push({date:e.date_back, per:e.per_back, who:me,
      text:me+' สอน '+(e.subject_give||'')+' '+c+(e.room_give?' ห้อง '+e.room_give:''), sub:'สอนคืนในเวลาคาบ '+(e.y_sub||'')+' ของ'+y});
    return out;
  };
  // engine tags still say "Me / Y" inside stored rows — translate for display only
  A.humanWarn=function(t, e){
    var me=A.short(e.me_name)||'ผู้ลา', y=A.short(e.y_name)||'ครูสอนแทน';
    return String(t||'').replace(/⚠️\s*/g,'').replace(/ครู Me/g,me).replace(/ครู Y/g,y)
      .replace(/ประชุม Me/g,me+'ต้องงดประชุม').replace(/ประชุม Y/g,y+'ต้องงดประชุม').trim();
  };

  // a period this entry fills that cannot really be taught: a holiday, or somebody on leave → {name, date, per, holiday?}, or null
  A.awayInEntry=function(e){
    var hol=S.holidayOn(e.date_absent); if(hol) return {name:e.y_name||e.y_id, date:e.date_absent, per:e.per_give, holiday:hol.name};
    hol=e.date_back?S.holidayOn(e.date_back):null; if(hol) return {name:e.me_name||e.me_id, date:e.date_back, per:e.per_back, holiday:hol.name};
    if(S.onLeave(e.y_id, e.date_absent, e.per_give)) return {name:e.y_name||e.y_id, date:e.date_absent, per:e.per_give};
    if(e.date_back && S.onLeave(e.me_id, e.date_back, e.per_back)) return {name:e.me_name||e.me_id, date:e.date_back, per:e.per_back};
    return null;
  };

  function sameSlot(a, b){ return a.me_id===b.me_id && String(a.date_absent).slice(0,10)===String(b.date_absent).slice(0,10) && String(a.per_give)===String(b.per_give); }
  function clashText(log, entry, skipId){
    var cf=S.ledgerConflicts(log, entry, skipId);
    return cf.length ? 'ชนกับรายการที่มีอยู่ — '+S.ledgerConflictText(cf[0]) : '';
  }
  /* write-gates: the stable app's three checks in the same order, plus the leave check.
     skipId = the entry being edited: it does not stand in its own way. */
  function entryIssue(entry, skipId){
    if(!A.sem()) return 'ยังไม่มีภาคเรียน';
    if(A.readOnly()) return S.readOnlyText();
    var log=A.log();
    for(var i=0;i<log.length;i++){ var ex=log[i];
      if(ex && ex.id!==skipId && ex.status!=='ยกเลิก' && sameSlot(ex, entry))
        return 'คาบนี้มีผู้สอนแทนอยู่แล้ว — '+(ex.y_name||ex.y_id)+' (สถานะ: '+ex.status+') หากต้องการเปลี่ยน ให้กด “แก้ไข” ที่รายการเดิม'; }
    var cf=clashText(log, entry, skipId); if(cf) return cf;
    var aw=A.awayInEntry(entry);
    if(aw && aw.holiday) return A.dMid(aw.date)+' เป็นวันหยุด ('+aw.holiday+') จึงจัดสอนในวันนั้นไม่ได้';
    return aw ? aw.name+' ลาอยู่ ('+A.dMid(aw.date)+' คาบ '+aw.per+') จึงมาสอนคาบนั้นไม่ได้' : '';
  }
  A.commitEntry=function(entry){
    var bad=entryIssue(entry); if(bad) return {ok:false, error:bad};
    var log=A.log(); log.push(entry);
    var r=STORE.save();
    if(!r.ok){ log.pop(); return {ok:false, error:r.error}; }
    return {ok:true, id:entry.id};
  };

  /* ───────── editing a saved entry ─────────
     The new version takes the old one's place (same id and position) in ONE save, so the period is never
     left uncovered and a refused save leaves the old entry whole. What was agreed or approved was the old
     arrangement, so an edited entry always goes back to เสนอ. */
  A.canEdit=function(e){ return !A.readOnly() && e.status!=='ยกเลิก' && !S.isFinished(e) && !S.holidayOn(e.date_absent); };   // on a holiday there is nothing to cover: cancel it
  A.sameDeal=function(a, b){
    return a.y_id===b.y_id && (!!a.y_id || a.y_name===b.y_name) && S.isSubOnly(a)===S.isSubOnly(b) &&
      (S.isSubOnly(a) || (String(a.date_back).slice(0,10)===String(b.date_back).slice(0,10) && String(a.per_back)===String(b.per_back)));
  };
  A.replaceEntry=function(id, entry){
    var f=S.findLogEntry(id);
    if(!f || f.e.status==='ยกเลิก') return {ok:false, error:'รายการเดิมถูกลบหรือยกเลิกไปแล้ว'};
    if(!sameSlot(f.e, entry)) return {ok:false, error:'แก้ได้เฉพาะคาบเดิม'};
    var bad=entryIssue(entry, id); if(bad) return {ok:false, error:bad};
    var old=f.e, next={}; for(var k in entry) next[k]=entry[k];
    next.id=id; next.created_at=old.created_at; next.status='เสนอ';
    f.log[f.i]=next;
    var r=STORE.save(); if(!r.ok){ f.log[f.i]=old; return {ok:false, error:r.error}; }
    return {ok:true, id:id, old:old, next:next};
  };
  // put the old version back, unless its slots were taken meanwhile. Its approval was counted when it was given.
  A.undoReplace=function(x){
    if(A.readOnly()) return {ok:false, error:S.readOnlyText()};
    var f=S.findLogEntry(x.id);
    if(!f || f.e!==x.next || f.e.status!=='เสนอ') return {ok:false, error:'รายการนี้ถูกแก้ต่อไปแล้ว'};
    var cf=clashText(f.log, x.old, x.id); if(cf) return {ok:false, error:cf};
    f.log[f.i]=x.old;
    var r=STORE.save(); if(!r.ok){ f.log[f.i]=x.next; return {ok:false, error:r.error}; }
    return {ok:true};
  };
  // the one way every page saves a proposal: a new one, or (editId) a new version of a saved one
  A.saveProposal=function(entry, editId, link){
    var r=editId?A.replaceEntry(editId, entry):A.commitEntry(entry); if(!r.ok) return r;
    var o=link?{go:A.packetHref(entry), label:'ดูตารางไปคุย'}:{};
    // arranging a leave round period by period: offer the next open one straight away
    var nx=link && !editId ? A.nextOpen((S.leaveRoundFor(entry.me_id, entry.date_absent)||{}).round, entry.date_absent, entry.per_give) : null;
    if(nx) o={go:nx.href, label:'คาบถัดไป: '+A.dShort(nx.date)+' คาบ '+nx.per, long:true};
    if(editId) o.undo=function(){
      var u=A.undoReplace(r);
      if(!u.ok){ A.rerender(); A.tell('เลิกทำไม่ได้', '<p>'+h(u.error)+'</p>'); return; }
      A.toast('กลับเป็นรายการเดิมแล้ว — '+A.partnerLabel(r.old));
      // the packet page is named after the partner, who may just have changed back
      if(A.route.name==='packet' && location.hash!==A.packetHref(r.old)) A.go(A.packetHref(r.old)); else A.rerender();
    };
    A.toast((editId?'แก้ไขข้อเสนอแล้ว':'บันทึกข้อเสนอแล้ว')+' — '+A.partnerLabel(entry), o);
    return r;
  };
  // undo=true puts back a status changed a moment ago: it is not a new approval, and undoing one takes it off the count
  A.setStatus=function(id, st, undo){
    if(A.readOnly()) return {ok:false, error:S.readOnlyText()};
    var f=S.findLogEntry(id); if(!f) return {ok:false, error:'ไม่พบรายการ'};
    var blk=S.statusChangeBlocked(f, st); if(blk) return {ok:false, error:blk};
    var old=f.e.status; if(old===st) return {ok:true};
    var n=STORE.data.approvedSinceBackup||0;
    f.e.status=st;
    if(!undo) S.bumpApprovalIfNeeded(old, st); else if(old==='อนุมัติแล้ว') STORE.data.approvedSinceBackup=Math.max(0, n-1);
    var r=STORE.save(); if(!r.ok){ f.e.status=old; STORE.data.approvedSinceBackup=n; return r; }
    return {ok:true, was:old};
  };
  /* takes entries, and optionally the leave round they were made for, out of the semester in ONE save.
     → {ok, undo()}; undo puts everything back where it was, unless its slots or dates were taken meanwhile */
  A.removeEntries=function(ids, roundId){
    if(A.readOnly()) return {ok:false, error:S.readOnlyText()};
    var sem=A.sem(), semId=STORE.data.activeSemester, log=sem.log, leaves=sem.leaves||[], out=[], round=null, ri=-1;
    log.forEach(function(e, i){ if(ids.indexOf(e.id)>=0) out.push({e:e, i:i}); });
    leaves.forEach(function(r, i){ if(roundId && r.id===roundId){ round=r; ri=i; } });
    if(out.length!==ids.length || (roundId && !round)) return {ok:false, error:'ไม่พบรายการ — อาจถูกลบไปแล้ว'};
    sem.log=log.filter(function(e){ return ids.indexOf(e.id)<0; });
    sem.leaves=leaves.filter(function(r){ return r!==round; });
    var r=STORE.save(); if(!r.ok){ sem.log=log; sem.leaves=leaves; return {ok:false, error:r.error}; }
    return {ok:true, undo:function(){
      if(A.readOnly()) return {ok:false, error:S.readOnlyText()};
      if(STORE.data.activeSemester!==semId) return {ok:false, error:'เปลี่ยนภาคเรียนไปแล้ว'};
      var sm=A.sem(), L=sm.log, V=sm.leaves||[], nl=L.slice(), nv=V.slice(), bad='';
      out.forEach(function(x){
        if(S.findLogEntry(x.e.id)) bad=bad||'รายการนี้กลับมาแล้ว';
        else if(x.e.status!=='ยกเลิก') bad=bad||clashText(L, x.e, x.e.id);
        nl.splice(Math.min(x.i, nl.length), 0, x.e); });
      if(round){
        (round.days||[]).forEach(function(d){ if(S.leaveRoundFor(round.teacherId, d.date)) bad=bad||'วันที่ '+A.dMid(d.date)+' อยู่ในรอบการลาอื่นแล้ว'; });
        nv.splice(Math.min(ri, nv.length), 0, round);
      }
      if(bad) return {ok:false, error:bad};
      sm.log=nl; sm.leaves=nv;
      var u=STORE.save(); if(!u.ok){ sm.log=L; sm.leaves=V; return {ok:false, error:u.error}; }
      return {ok:true};
    }};
  };
  // what a leave round's days hold: every entry of that teacher on those dates, cancelled ones too
  A.entriesOn=function(tid, dates){ return A.log().filter(function(e){ return e.me_id===tid && dates.indexOf(String(e.date_absent).slice(0,10))>=0; }); };
  A.canDelete=function(e){ return !A.readOnly() && (e.status==='เสนอ' || e.status==='ยกเลิก'); };
  A.deleteEntry=function(id){
    var f=S.findLogEntry(id); if(!f) return {ok:false, error:'ไม่พบรายการ'};
    if(!A.readOnly() && !A.canDelete(f.e)) return {ok:false, error:'รายการที่รออนุมัติหรืออนุมัติแล้ว ให้เปลี่ยนเป็น “ยกเลิก” ก่อน แล้วจึงลบ'};
    return A.removeEntries([id]);
  };

  /* ───────── timetable renderer (approved base + optional overlay) ─────────
     `entries` is the list applied on top of the base timetable. A row that is
     not yet อนุมัติแล้ว renders as a draft, so a simulation can never be
     mistaken for the real thing. */
  function parts(subject, group, room){ var b=[]; if(subject) b.push(subject); if(group) b.push(A.cls(group)); if(room) b.push('ห้อง '+room); return b.join(' · ')||'—'; }
  function ttMatches(tid, dateISO, per, entries){
    var out=[], p=String(per);
    for(var i=0;i<entries.length;i++){ var e=entries[i], da=String(e.date_absent||'').slice(0,10), db=String(e.date_back||'').slice(0,10);
      if(e.me_id===tid && da===dateISO && String(e.per_give)===p) out.push({e:e, role:'meOut'});
      else if(e.y_id && e.y_id===tid && da===dateISO && String(e.per_give)===p) out.push({e:e, role:'yIn'});
      else if(e.y_id && e.y_id===tid && db && db===dateISO && String(e.per_back)===p) out.push({e:e, role:'yOut'});
      else if(e.me_id===tid && db && db===dateISO && String(e.per_back)===p) out.push({e:e, role:'meIn'});
    }
    return out;
  }
  A.ttMatches=ttMatches;   // also used by js/mine.js
  function ttBase(eng, tid, day, per){
    var row=eng?eng.row(tid, day, per):null;
    if(!row){
      if(eng && String(eng.displayLunch(tid, day))===String(per)) return {cls:'tt-lunch', html:'<div class="tt-cell tt-dim">พักกลางวัน</div>'};
      return {cls:'', html:'<div class="tt-cell tt-blank">—</div>'};
    }
    if(row.status==='NON_TEACHING') return {cls:'tt-nt', html:'<div class="tt-cell tt-dim">'+h(row.raw_cell||row.room||row.subject||'กิจกรรม')+'</div>'};
    return {cls:'', html:'<div class="tt-cell"><div class="tt-main">'+h(row.subject||'—')+'</div><div class="tt-sub">'+h(A.cls(row.group))+'</div><div class="tt-sub">ห้อง '+h(row.room||'—')+'</div></div>'};
  }
  function ttSwap(m, day, per, notes){
    var e=m.e, draft=e.status!=='อนุมัติแล้ว', tag='', dr=draft?'ร่าง · ':'';
    var meClass=parts(e.subject_give, e.group_give, e.room_give), yRoom=e.y_room||e.room_back||'';
    var yClass=parts(e.y_sub, e.group_give, yRoom), me=e.me_name||e.me_id, y=e.y_name||e.y_id;
    var stamp=(draft?'ข้อเสนอ (ยังไม่อนุมัติ)':'ตามบันทึก')+' ลงวันที่ '+S.beShort(e.date_proposed||e.created_at||'');
    var pre='คาบ '+per+' วัน'+day+': ', cls=(draft?' tt-draft':'');
    function mv(d,p,dt){ return (dt?A.dShort(dt):'วัน'+d)+' คาบ '+p; }
    if(m.role==='meOut'){
      if(S.isSubOnly(e)){
        var who=h(y)+(S.isExternalSub(e)?' (นอกระบบ'+(e.y_note?' · '+h(e.y_note):'')+')':'');
        notes.push(pre+'มีผู้มาสอนแทน — '+y+(S.isExternalSub(e)?' (นอกระบบ)':'')+'; ไม่มีการสอนคืน '+stamp);
        return {cls:'tt-out'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'มีคนแทน</div><div class="tt-sub">'+h(meClass)+'</div><div class="tt-by">ผู้สอนแทน: '+who+'</div></div>'};
      }
      notes.push(pre+'คาบของครูคนนี้ ('+meClass+') ย้ายไป '+mv(e.day_back,e.per_back,e.date_back)+'; '+y+' ใช้เวลานี้สอน '+yClass+' — '+stamp);
      return {cls:'tt-out'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'ย้ายออก</div><div class="tt-main">→ '+h(mv(e.day_back,e.per_back,e.date_back))+'</div><div class="tt-sub">'+h(meClass)+'</div><div class="tt-by">แลกกับ: '+h(y)+'</div></div>'};
    }
    if(m.role==='yIn'){
      if(S.isSubOnly(e)){
        notes.push(pre+'สอนแทน '+me+' — '+meClass+'; ไม่มีการสอนคืน '+stamp);
        return {cls:'tt-in'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'สอนแทน</div><div class="tt-main">'+h(e.subject_give||'—')+'</div><div class="tt-sub">'+h(A.cls(e.group_give))+' · ห้อง '+h(e.room_give||'—')+'</div><div class="tt-by">แทน '+h(me)+'</div></div>'};
      }
      notes.push(pre+'คาบของครูคนนี้ ('+yClass+') ย้ายมาจาก '+mv(e.day_back,e.per_back,e.date_back)+'; ใช้เวลาแทน '+me+' — '+stamp);
      return {cls:'tt-in'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'ย้ายเข้า</div><div class="tt-main">'+h(e.y_sub||'—')+'</div><div class="tt-sub">'+h(A.cls(e.group_give))+' · ห้อง '+h(yRoom||'—')+'</div><div class="tt-by">จาก '+h(mv(e.day_back,e.per_back,e.date_back))+'</div></div>'};
    }
    if(m.role==='yOut'){
      notes.push(pre+'คาบของครูคนนี้ ('+yClass+') ย้ายไป '+mv(e.day_give,e.per_give,e.date_absent)+'; '+me+' ใช้เวลานี้สอน '+meClass+' — '+stamp);
      return {cls:'tt-out'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'ย้ายออก</div><div class="tt-main">→ '+h(mv(e.day_give,e.per_give,e.date_absent))+'</div><div class="tt-sub">'+h(yClass)+'</div><div class="tt-by">แลกกับ: '+h(me)+'</div></div>'};
    }
    notes.push(pre+'คาบของครูคนนี้ ('+meClass+') ย้ายมาจาก '+mv(e.day_give,e.per_give,e.date_absent)+'; ใช้เวลาแทน '+y+' — '+stamp);
    return {cls:'tt-in'+cls, html:'<div class="tt-cell"><div class="tt-flag">'+dr+'ย้ายเข้า</div><div class="tt-main">'+h(e.subject_give||'—')+'</div><div class="tt-sub">'+h(A.cls(e.group_give))+' · ห้อง '+h(e.room_give||'—')+'</div><div class="tt-by">จาก '+h(mv(e.day_give,e.per_give,e.date_absent))+'</div></div>'};
  }
  A.ttWeek=function(tid, weekStart, entries, opt){
    opt=opt||{};
    var eng=A.eng(), notes=[], meta=(A.sem()||{}).meta||{}, t=A.teacher(tid), anyDraft=false, changed=0;
    var body='';
    S.DAYS.forEach(function(dy){
      var dateISO=S.ttDateForDay(weekStart, dy);
      var hol=S.holidayOn(dateISO);
      body+='<tr'+(hol?' class="tt-hol"':'')+'><th class="tt-day" scope="row">'+h(dy)+'<span>'+h(A.dShort(dateISO).replace(/^\S+\s/,''))+'</span>'+(hol?'<span class="tt-hol-n">หยุด</span>':'')+'</th>';
      if(hol) notes.push('วัน'+dy+'ที่ '+A.dMid(dateISO).replace(/^\S+\s/,'')+' เป็นวันหยุด: '+hol.name);
      for(var per=1;per<=9;per++){
        var ms=ttMatches(tid, dateISO, per, entries), cell;
        if(ms.length>1){
          notes.push('คาบ '+per+' วัน'+dy+': มี '+ms.length+' รายการซ้อนกันในคาบเดียว — ต้องแก้รายการแลกคาบก่อนใช้ตารางนี้');
          cell={cls:'tt-clash', html:'<div class="tt-cell"><div class="tt-flag">สอนซ้อน '+ms.length+' รายการ</div><div class="tt-by">ตารางนี้ยังใช้ไม่ได้จนกว่าจะแก้</div></div>'};
          changed++;
        } else if(ms.length===1){ cell=ttSwap(ms[0], dy, per, notes); changed++; if(ms[0].e.status!=='อนุมัติแล้ว') anyDraft=true; }
        else cell=ttBase(eng, tid, dy, String(per));
        body+='<td class="'+cell.cls+'">'+cell.html+'</td>';
      }
      body+='</tr>';
    });
    var head='<tr><th class="tt-corner">วัน</th>'; for(var p=1;p<=9;p++) head+='<th>คาบ '+A.pad2(p)+'</th>'; head+='</tr>';
    return '<section class="tt-week'+(anyDraft?' is-draft':'')+(notesLong(notes)?' tt-notes-2':'')+'">'+
      '<header class="tt-head"><div><h3 class="tt-title">'+h(opt.title||('ตารางสอน '+(t?t.name:tid)))+'</h3>'+
        '<p class="tt-subtitle">สัปดาห์ '+h(A.span(weekStart, S.ttAddDays(weekStart,4)))+(opt.note?' · '+h(opt.note):'')+'</p></div>'+
        '<div class="tt-meta">'+(anyDraft?'<span class="tt-stamp">ตารางจำลอง — มีข้อเสนอที่ยังไม่อนุมัติ</span>':'')+
          '<span>รหัสครู '+h(tid)+' · ภาคเรียน '+h(meta.label||'—')+'</span></div></header>'+
      '<div class="tt-scroll"><table class="tt-table tt-grid"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>'+
      (notes.length?'<ol class="tt-foot">'+notes.map(function(n){ return '<li>'+h(n)+'</li>'; }).join('')+'</ol>':
        (opt.quietEmpty?'':'<p class="tt-foot-none">สัปดาห์นี้ไม่มีคาบที่เปลี่ยนแปลง</p>'))+
    '</section>';
  };
  // more than ~6 printed lines of footnotes: print them in two columns
  function notesLong(notes){ var n=0; notes.forEach(function(t){ n+=Math.max(1, Math.ceil(String(t).length/150)); }); return n>6; }

  /* ───────── print fit: one week = one A4 landscape sheet ─────────
     Changed cells (flag, arrow, partner) are much taller than plain ones, so the
     page height cannot be guessed. Just before printing, body.printing lays every
     week out at paper width (277mm, the same rules print uses), measures it, then
     either stretches the five day rows to fill the sheet or, if the week is still
     too tall, scales it down (zoom) so nothing spills onto a near-empty page. */
  var MM=96/25.4, PAGE_W=277, PAGE_H=186, ROW_MIN=14, ROW_MAX=30;
  function mm(el){ return el.getBoundingClientRect().height/MM; }
  A.fitPrint=function(){
    var weeks=[].slice.call(document.querySelectorAll('.tt-week')); if(!weeks.length) return;
    document.body.classList.add('printing');
    weeks.forEach(function(w){
      w.style.zoom=''; w.style.width=''; w.style.setProperty('--tt-row-h', ROW_MIN+'mm');
      var rows=[].slice.call(w.querySelectorAll('.tt-grid tbody tr')), nat=rows.map(mm), H=mm(w);
      var room=PAGE_H-(H-nat.reduce(function(s,r){ return s+r; },0));
      function total(T){ return nat.reduce(function(s,r){ return s+Math.max(r,T); },0); }
      if(total(ROW_MIN)<=room){                       // fits: let the rows fill the sheet
        var lo=ROW_MIN, hi=ROW_MAX;
        for(var i=0;i<16;i++){ var mid=(lo+hi)/2; if(total(mid)<=room) lo=mid; else hi=mid; }
        w.style.setProperty('--tt-row-h', lo.toFixed(1)+'mm'); return;
      }
      var f=1;                                        // too tall: widen + scale down until it fits
      for(var k=0;k<4;k++){ f=Math.min(1, f*PAGE_H/(mm(w)*f)); w.style.width=(PAGE_W/f).toFixed(1)+'mm'; }
      w.style.zoom=f.toFixed(3);
    });
  };
  A.unfitPrint=function(){
    document.body.classList.remove('printing');
    document.querySelectorAll('.tt-week').forEach(function(w){ w.style.zoom=''; w.style.width=''; w.style.removeProperty('--tt-row-h'); });
  };
  window.addEventListener('beforeprint', A.fitPrint);
  window.addEventListener('afterprint', A.unfitPrint);
  A.ttLegend='<div class="tt-legend no-print"><span><i class="lg in"></i>ย้ายเข้า / สอนแทน</span><span><i class="lg out"></i>ย้ายออก / มีคนสอนแทน</span><span><i class="lg draft"></i>กรอบประ = ข้อเสนอที่ยังไม่อนุมัติ</span></div>';
  A.weeksOf=function(entries, tid){
    var set=Object.create(null);
    entries.forEach(function(e){ if(tid && e.me_id!==tid && e.y_id!==tid) return;
      var a=S.ttWeekStart(e.date_absent), b=e.date_back?S.ttWeekStart(e.date_back):''; if(a) set[a]=1; if(b) set[b]=1; });
    return Object.keys(set).sort();
  };

  /* ───────── dialog / toast / teacher picker ───────── */
  var dlg;
  A.dialog=function(html, opt){
    opt=opt||{};
    dlg=document.getElementById('dlg');
    dlg.className='dlg '+(opt.cls||'');
    dlg.innerHTML='<div class="dlg-box">'+html+'</div>';
    A.beEcho(dlg);
    if(!dlg.open) dlg.showModal();
    // a late close event from the previous dialog must not tear down the one just opened
    dlg.onclose=function(){ if(dlg.open) return; dlg.innerHTML=''; if(opt.onClose) opt.onClose(); };
    var f=dlg.querySelector('[autofocus]'); if(f) f.focus();
    return dlg;
  };
  A.closeDialog=function(){ var d=document.getElementById('dlg'); if(d&&d.open) d.close(); };
  A.acts.dlgClose=A.closeDialog;
  A.ask=function(o){
    return new Promise(function(res){
      var done=false;
      A.dialog('<h2 class="dlg-h">'+h(o.title)+'</h2>'+(o.body?'<div class="dlg-body">'+o.body+'</div>':'')+
        '<div class="dlg-acts"><button class="btn" data-act="dlgClose">'+h(o.cancel||'ยกเลิก')+'</button>'+
        (o.alt?'<button class="btn" id="askAlt">'+h(o.alt)+'</button>':'')+   // a second way to go ahead → 'alt'
        '<button class="btn '+(o.danger?'btn-danger':'btn-primary')+'" id="askOk" autofocus>'+h(o.ok||'ตกลง')+'</button></div>',
        {cls:'dlg-sm', onClose:function(){ if(!done) res(false); }});
      document.getElementById('askOk').onclick=function(){ done=true; A.closeDialog(); res(true); };
      if(o.alt) document.getElementById('askAlt').onclick=function(){ done=true; A.closeDialog(); res('alt'); };
    });
  };
  A.tell=function(title, body){ A.dialog('<h2 class="dlg-h">'+h(title)+'</h2><div class="dlg-body">'+body+'</div><div class="dlg-acts"><button class="btn btn-primary" data-act="dlgClose" autofocus>รับทราบ</button></div>',{cls:'dlg-sm'}); };
  var toastT;
  A.toast=function(msg, o){
    o=o||{}; var t=document.getElementById('toast');
    t.innerHTML='<span>'+h(msg)+'</span>'+(o.undo?'<button class="toast-go" id="toastUndo">เลิกทำ</button>':'')+(o.go?'<a class="toast-go" href="'+h(o.go)+'">'+h(o.label||'ดู')+'</a>':'');
    var go=t.querySelector('a.toast-go'); if(go) go.onclick=function(){ setTimeout(A.hideToast, 0); };   // the link's page has its own buttons there
    if(o.undo) document.getElementById('toastUndo').onclick=function(){ A.hideToast(); o.undo(); };
    t.className='toast show'+(o.bad?' bad':''); clearTimeout(toastT);
    toastT=setTimeout(A.hideToast, (o.undo||o.long)?10000:(o.bad?7000:4200));
  };
  // emptied as well as hidden, so an expired undo button cannot be reached with Tab
  A.hideToast=function(){ var t=document.getElementById('toast'); clearTimeout(toastT); t.className='toast'; t.innerHTML=''; };

  // A committed teacher only ever changes by picking from the list (audit F06).
  A.pickTeacher=function(cur, onPick, opt){
    opt=opt||{};
    var list=A.teachers(), first=opt.first||[];
    A.dialog('<h2 class="dlg-h">'+h(opt.title||'เลือกครู')+'</h2>'+
      '<div class="pick-search">'+icon('search')+'<input id="tpQ" class="inp" type="search" placeholder="พิมพ์ชื่อหรือรหัสครู" autocomplete="off" autofocus></div>'+
      '<ul class="pick-list" id="tpL" role="listbox"></ul>'+
      '<div class="dlg-acts"><button class="btn" data-act="dlgClose">ปิด</button></div>', {cls:'dlg-pick'});
    var q=document.getElementById('tpQ'), ul=document.getElementById('tpL'), act=0, shown=[];
    function draw(){
      var s=q.value.trim().toLowerCase();
      var base=s?list.filter(function(t){ return (t.id+' '+t.name).toLowerCase().indexOf(s)>=0; }):
        first.map(function(id){ return A.teacher(id); }).filter(Boolean).concat(list.filter(function(t){ return first.indexOf(t.id)<0; }));
      shown=base.slice(0,80); if(act>=shown.length) act=0;
      ul.innerHTML=shown.length?shown.map(function(t,i){
        return '<li role="option" data-id="'+h(t.id)+'" class="'+(i===act?'on ':'')+(t.id===cur?'cur':'')+'"><b>'+h(t.name)+(t.id===cur?icon('check'):'')+'</b><span>'+h(t.id)+'</span></li>'; }).join('')+
        (base.length>80?'<li class="more">… พิมพ์เพื่อค้นหาเพิ่ม ('+base.length+' คน)</li>':'')
        :'<li class="more">ไม่พบครูที่ตรงกับคำค้น</li>';
    }
    function choose(id){ if(!id) return; A.closeDialog(); onPick(id); }
    q.oninput=function(){ act=0; draw(); };
    q.onkeydown=function(ev){
      if(ev.key==='ArrowDown'){ ev.preventDefault(); act=Math.min(act+1, shown.length-1); draw(); }
      else if(ev.key==='ArrowUp'){ ev.preventDefault(); act=Math.max(act-1,0); draw(); }
      else if(ev.key==='Enter'){ ev.preventDefault(); if(shown[act]) choose(shown[act].id); }
      var on=ul.querySelector('.on'); if(on) on.scrollIntoView({block:'nearest'});
    };
    ul.onclick=function(ev){ var li=ev.target.closest('li[data-id]'); if(li) choose(li.getAttribute('data-id')); };
    draw();
  };
  A.whoButton=function(id, act, label){
    var t=A.teacher(id);
    return '<button class="who" data-act="'+act+'" title="เปลี่ยนครู">'+icon('user')+
      '<span class="who-l">'+h(label||'ครู')+'</span><span class="who-n">'+(t?h(t.name)+' <i>'+h(t.id)+'</i>':'เลือกครู…')+'</span>'+icon('chev')+'</button>';
  };

  /* ───────── downloads / lazy assets ───────── */
  A.download=function(blob, name){
    var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1500);
  };
  var loaded={};
  A.loadScript=function(src){
    if(loaded[src]) return loaded[src];
    loaded[src]=new Promise(function(res, rej){
      var s=document.createElement('script'); s.src=src;
      s.onload=function(){ res(); }; s.onerror=function(){ delete loaded[src]; rej(new Error('โหลด '+src+' ไม่สำเร็จ')); };
      document.head.appendChild(s);
    });
    return loaded[src];
  };
  A.needXLSX=function(){ return (typeof XLSX!=='undefined') ? Promise.resolve() : A.loadScript('assets/xlsx.js'); };

  /* ───────── audit banners (ledger reports, recomputed every render) ───────── */
  A.auditHTML=function(opt){
    opt=opt||{};
    if(!A.sem()) return '';
    var a=S.auditActive(), out='', today=S.todayISO();
    if(a.collisions.length){
      out+='<div class="banner bad">'+icon('warn')+'<div><b>พบการสอนซ้อน '+a.collisions.length+' จุด — ต้องแก้ก่อนใช้ตารางหรือเอกสาร</b><ul>'+
        a.collisions.map(function(c){
          var e0=c.claims[0].entry, who=(c.claims[0].tid===e0.me_id)?(e0.me_name||e0.me_id):(e0.y_name||e0.y_id);
          return '<li>'+h(who)+(c.kind==='BUSY'?' ถูกจองให้สอน ':' ยกคาบ ')+h(A.dMid(c.date))+' คาบ '+h(c.period)+(c.kind==='BUSY'?' พร้อมกัน ':' ให้คนอื่น ')+c.claims.length+' รายการ</li>'; }).join('')+
        '</ul>'+(opt.link!==false?'<a href="#list">เปิดรายการแลกคาบเพื่อยกเลิกรายการที่ซ้อน</a>':'')+'</div></div>';
    }
    if(opt.collisionsOnly) return out;
    // a leave round added after a swap was saved can land on a period somebody promised to teach
    var away=A.live().map(function(e){ var w=A.awayInEntry(e); return w && String(w.date).slice(0,10)>=today ? {e:e, w:w} : null; }).filter(Boolean);
    if(away.length){
      out+='<div class="banner bad">'+icon('warn')+'<div><b>มี '+away.length+' รายการที่นัดสอนตรงวันลาหรือวันหยุด — ต้องเปลี่ยนวัน เปลี่ยนคน หรือยกเลิก</b><ul>'+
        away.map(function(x){ return '<li>'+h(x.w.name)+' · '+h(A.dMid(x.w.date))+' คาบ '+h(x.w.per)+(x.w.holiday?' ('+h(x.w.holiday)+')':' (ลา)')+' · <a href="'+A.packetHref(x.e)+'">เปิดรายการ</a>'+
          (A.canEdit(x.e)?' · <button class="linkbtn" data-act="editEntry" data-id="'+h(x.e.id)+'">แก้ไข</button>':'')+'</li>'; }).join('')+'</ul></div></div>';
    }
    var unc=opt.futureOnly?a.uncovered.filter(function(u){ return u.date>=today; }):a.uncovered;
    if(opt.skip) unc=unc.filter(function(u){ return !opt.skip(u); });
    if(unc.length){
      out+='<div class="banner warn">'+icon('warn')+'<div><b>มี '+unc.length+' คาบที่ลาแล้วยังไม่มีคนสอนแทน</b><ul>'+
        unc.slice(0,8).map(function(u){ return '<li><a href="#pick/'+h(u.date)+'/'+h(u.period)+'" data-act="findFor" data-tid="'+h(u.teacher_id)+'" title="หาคนแทนคาบนี้">'+h(A.tName(u.teacher_id))+' · '+h(A.dMid(u.date))+' คาบ '+h(u.period)+
          (u.subject?' · '+h(u.subject)+' '+h(A.cls(u.group)):'')+'</a>'+(u.cancelled?' <span class="muted">(ยกเลิกไป '+u.cancelled+' รายการ)</span>':'')+'</li>'; }).join('')+
        (unc.length>8?'<li class="muted">… และอีก '+(unc.length-8)+' คาบ</li>':'')+'</ul></div></div>';
    }
    return out;
  };

  /* ───────── router + delegation ───────── */
  A.route={name:'plan', args:[]};
  A.go=function(hash){ if(location.hash===hash) A.render(); else location.hash=hash; };
  function parse(){ var p=decodeURIComponent((location.hash||'#plan').slice(1)).split('/'); var n=p.shift()||'plan';
    if(!A.pages[n]) n='plan'; A.route={name:n, args:p}; }
  A.render=function(){
    parse();
    var view=document.getElementById('view'), form=document.getElementById('formView'), r=A.route;
    var nav=(A.pages[r.name].nav)||r.name;
    document.querySelectorAll('.topnav a').forEach(function(a){ var on=a.getAttribute('data-nav')===nav; a.classList.toggle('on', on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
    document.body.setAttribute('data-route', r.name);
    A.renderShell();
    var isForm=(r.name==='form');
    view.hidden=isForm; form.hidden=!isForm;
    try{
      if(isForm) A.pages.form.render(form, r.args);
      else { A.bleed=false; view.innerHTML=A.pages[r.name].render(r.args)||''; view.classList.toggle('bleed', !!A.bleed); if(A.pages[r.name].after) A.pages[r.name].after(view, r.args); }
    }catch(err){
      console.error(err);
      view.hidden=false; form.hidden=true; view.classList.remove('bleed');
      view.innerHTML='<div class="banner bad">'+icon('warn')+'<div><b>หน้านี้แสดงผลไม่สำเร็จ</b><p>'+S.esc(err&&err.message||err)+'</p><p class="muted">ข้อมูลของคุณไม่ถูกแก้ไข — ลองกลับไปหน้าแผน หรือโหลดหน้าใหม่</p></div></div>';
    }
    A.beEcho();
  };
  // independently scrolling panes (data-scroll-key) keep their position across a re-render
  /* every render rebuilds the page, so a keyboard user would be thrown back to the top after each choice:
     describe the focused control by what stays the same, and focus its new copy */
  function focusMark(){
    var el=document.activeElement; if(!el || el===document.body || !el.closest('.view')) return null;
    var sel=el.tagName.toLowerCase();
    [].forEach.call(el.attributes, function(a){ if(a.name==='id' || a.name==='name' || a.name==='href' || a.name.indexOf('data-')===0 || (a.name==='value' && el.type==='radio')) sel+='['+a.name+'="'+a.value.replace(/["\\]/g,'\\$&')+'"]'; });
    return {sel:sel, i:[].indexOf.call(document.querySelectorAll(sel), el)};
  }
  function focusBack(m){
    if(!m || document.activeElement!==document.body) return;
    var all=document.querySelectorAll(m.sel), el=all[m.i]||all[0]||document.getElementById('view');   // gone (filtered out): stay in the page
    el.focus({preventScroll:true});
  }
  // date boxes show whatever calendar the Mac uses; say the date in พ.ศ. beside each one
  A.beEcho=function(root){
    (root||document).querySelectorAll('input[type=date]').forEach(function(el){
      var s=el.nextElementSibling;
      if(!s || !s.classList.contains('be-echo')){ s=document.createElement('small'); s.className='be-echo'; el.after(s); }
      s.textContent=el.value?A.dMid(el.value):'';
    });
  };
  document.addEventListener('input', function(ev){ if(ev.target.type==='date') A.beEcho(ev.target.parentNode); });
  A.rerender=function(keepScroll){
    var y=window.scrollY, panes={}, mark=focusMark();
    document.querySelectorAll('[data-scroll-key]').forEach(function(el){ panes[el.getAttribute('data-scroll-key')]=el.scrollTop; });
    A.render();
    if(keepScroll!==false){ window.scrollTo(0,y);
      document.querySelectorAll('[data-scroll-key]').forEach(function(el){ var k=el.getAttribute('data-scroll-key'); if(panes[k]!=null) el.scrollTop=panes[k]; }); }
    focusBack(mark);
  };
  // A.showAt = id of the block to bring into view on the page being opened
  window.addEventListener('hashchange', function(){
    A.render(); window.scrollTo(0,0);
    var el=A.showAt && document.getElementById(A.showAt); A.showAt=null;
    if(el) el.scrollIntoView({block:'nearest'});
  });
  document.addEventListener('click', function(ev){
    var el=ev.target.closest('[data-act]'); if(!el) return;
    var fn=A.acts[el.getAttribute('data-act')]; if(fn){ fn(el, ev); }
  });
  document.addEventListener('change', function(ev){
    var el=ev.target.closest('[data-chg]'); if(!el) return;
    var fn=A.chgs[el.getAttribute('data-chg')]; if(fn) fn(el, ev);
  });
  document.addEventListener('input', function(ev){
    var el=ev.target.closest('[data-inp]'); if(!el) return;
    var fn=A.inps[el.getAttribute('data-inp')]; if(fn) fn(el, ev);
  });
  document.addEventListener('click', function(ev){   // backdrop click closes a dialog
    var d=document.getElementById('dlg'); if(d && ev.target===d) d.close();
  });

  /* ───────── the same store open in another tab ─────────
     Another tab's save arrives as a storage event: take its data at once. If this tab saves before that event
     lands, STORE.save refuses (core.js, P5) and calls onStale; reload AFTER the caller has rolled back. */
  A.syncStore=function(){
    STORE.loadError=null; STORE.load();
    if(!STORE.loadError) A.deriveMissing();
    A.invalidate(); A.hideToast();   // an undo offered on the old data no longer applies
    A.rerender();
  };
  window.addEventListener('storage', function(ev){
    if(ev.key!==null && ev.key!==S.STORE_KEY) return;
    if(STORE._raw===localStorage.getItem(S.STORE_KEY)) return;
    A.syncStore(); A.toast('อัปเดตตามการแก้ไขจากอีกแท็บแล้ว');
  });
  STORE.onStale=function(){ setTimeout(function(){
    A.syncStore(); A.toast('ข้อมูลเพิ่งถูกแก้จากอีกแท็บ — การแก้ล่าสุดในแท็บนี้ยังไม่ถูกบันทึก กรุณาทำอีกครั้ง',{bad:true});
  },0); };

  /* shared status handlers (used by plan, list and packet views) */
  // list = [{id, from, to}] just changed; an entry that has moved on since is left alone
  A.toastStatus=function(msg, list, next){
    A.toast(msg, {go:next&&next.go, label:next&&next.label, undo:function(){
      var bad='';
      list.forEach(function(x){
        var f=S.findLogEntry(x.id), r=(f && f.e.status===x.to)?A.setStatus(x.id, x.from, true):{ok:false, error:'รายการนี้ถูกแก้ต่อไปแล้ว'};
        if(!r.ok) bad=bad||r.error; });
      A.rerender();
      if(bad) A.tell('เลิกทำไม่ได้', '<p>'+h(bad).replace(/\n/g,'<br>')+'</p>'); else A.toast('ย้อนกลับแล้ว');
    }});
  };
  var nextAt=0;
  A.acts.nextStatus=function(el){
    var id=el.getAttribute('data-id'), f=S.findLogEntry(id), n=f && NEXT[f.e.status], t=Date.now();
    if(!n || t-nextAt<700) return;   // a double click must not skip a step: the next button takes this one's place
    nextAt=t; changeStatus(id, n[0]);
  };
  A.chgs.setStatus=function(el){ changeStatus(el.getAttribute('data-id'), el.value); };
  function changeStatus(id, to){
    var r=A.setStatus(id, to), f=S.findLogEntry(id);
    if(!r.ok) A.tell('เปลี่ยนสถานะไม่ได้', '<p>'+h(r.error).replace(/\n/g,'<br>')+'</p>');
    else if(r.was && f) A.toastStatus(A.dMid(f.e.date_absent)+' คาบ '+f.e.per_give+' · '+A.partnerLabel(f.e)+' — '+(to==='ยกเลิก'?'ยกเลิกแล้ว':'เปลี่ยนเป็น “'+to+'” แล้ว'), [{id:id, from:r.was, to:to}]);
    A.rerender();
  }
  A.acts.delEntry=function(el){
    var id=el.getAttribute('data-id');
    A.ask({title:'ลบรายการนี้?', body:'<p>รายการจะหายไปจากทะเบียนและจากไฟล์สำรองครั้งต่อไป</p>', ok:'ลบ', danger:true}).then(function(y){
      if(!y) return; var r=A.deleteEntry(id);
      if(!r.ok) A.toast(r.error,{bad:true}); else A.toastRemoved('ลบรายการแล้ว', r);
      A.rerender();
    });
  };
  A.toastRemoved=function(msg, r, after){
    A.toast(msg, {undo:function(){
      var u=r.undo(); if(u.ok && after) after();
      A.rerender();
      if(u.ok) A.toast('นำกลับมาแล้ว'); else A.tell('เลิกทำไม่ได้', '<p>'+h(u.error).replace(/\n/g,'<br>')+'</p>');
    }});
  };
  A.acts.go=function(el){ A.go(el.getAttribute('data-go')); };
  A.acts.print=function(){ A.fitPrint(); window.print(); };
})();
