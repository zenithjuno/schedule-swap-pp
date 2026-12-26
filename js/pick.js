/* หน้า “หาคนแทน” — the selection workspace for ONE absent period.
   Left: every eligible candidate, real dates first. Right: the chosen
   candidate's detail, give-back week, caveats, and the save / simulate actions.
   Candidate generation and scoring are core.js (unchanged engine). */
(function(){
  'use strict';
  var A=window.APP, S=A.S, STORE=A.STORE, h=A.h, ui=A.ui, icon=A.icon;
  var pk=A.pk={slot:'', mode:'swap', sel:null, chosen:{}, q:'', sort:'rank', dept:'all'};
  var cur=null;   // last computed context, read by the handlers

  // editing: the page opens on a period that already has an entry (ctx.taken); saving puts the new choice in its place
  var from=null;   // where the edit was opened, and whose page that was
  A.acts.editEntry=function(el){
    var f=S.findLogEntry(el.getAttribute('data-id')); if(!f || !A.canEdit(f.e)) return;
    from={hash:location.hash||'#plan', me:null};
    if(ui.meId!==f.e.me_id){ from.me={meId:ui.meId, roundId:ui.roundId, date:ui.date}; ui.meId=f.e.me_id; ui.roundId=null; ui.date=null; }
    pk.slot=''; A.hideToast();   // it would sit on top of the save buttons
    A.go('#pick/'+String(f.e.date_absent).slice(0,10)+'/'+f.e.per_give);
  };
  // an entry of another teacher switches ผู้ลา for the edit only
  A.restoreMe=function(){ if(from && from.me){ ui.meId=from.me.meId; ui.roundId=from.me.roundId; ui.date=from.me.date; } from=null; };
  // after saving, or on "กลับ": an edit goes back to where it was opened. e = the saved entry
  A.leavePick=function(edit, e, date){
    var to=(edit && from)?from.hash:'#plan';
    if(e && to.indexOf('#packet/')===0) to=A.packetHref(e);   // that page is named after the partner
    pk.slot=''; if(edit) A.restoreMe();
    if(to==='#plan' && (e||date)) A.showAt='day-'+(e?e.date_absent:date);   // back to the day being arranged, not the top
    A.go(to);
  };
  A.acts.editBack=function(){ A.leavePick(true); };
  // the saved choice, as this page's own row key and week
  function savedKey(e){ return S.isSubOnly(e) ? e.y_id+'||' : e.y_id+'|'+e.day_back+'|'+e.per_back; }
  function savedWeek(e){ return Math.round((Date.parse(S.ttWeekStart(e.date_back))-Date.parse(S.ttWeekStart(e.date_absent)))/6048e5); }

  function ckey(c){ return c.Yid+'|'+(c.day2||'')+'|'+(c.per2||''); }
  // the absent teacher cannot teach a make-up while away: any leave day counts, not only the day being arranged.
  // Without a leave round for the day being arranged, that whole day counts as away.
  function awayAt(i, c, ctx){ return S.onLeave(ctx.me, i.giveback, c.per2) || (i.clash && !S.leaveRoundFor(ctx.me, i.giveback)); }
  // why a give-back date is impossible for this pair, or ''
  function closedAt(i, c, ctx){ var hol=S.holidayOn(i.giveback); return hol?'วันหยุด · '+hol.name:(awayAt(i, c, ctx)?'ตรงกับวันลา':''); }
  function allowed(c, ctx){
    if(S.onLeave(c.Yid, ctx.date, ctx.per)) return [];   // the covering teacher is away too
    return c.available_offsets.filter(function(off){ var i=c.offset_info[off]; return !i.blocked && inSem(i.giveback) && !closedAt(i, c, ctx); });
  }
  // a give-back outside the semester's own dates is not a real option
  function inSem(iso){ var m=(A.sem()||{}).meta||{}; return !(m.startDate && iso<m.startDate) && !(m.endDate && iso>m.endDate); }
  function wkLabel(off){ off=+off;
    return off===0?'สัปดาห์เดียวกับวันลา':off===1?'สัปดาห์ถัดไป':off===-1?'สัปดาห์ก่อนหน้า':off>1?('อีก '+off+' สัปดาห์'):('ก่อนหน้า '+(-off)+' สัปดาห์'); }
  function settle(c, ctx){
    var a=allowed(c, ctx); c._allowed=a;
    if(!a.length){ c._off=null; return; }
    // what each possible week would really look like, counting swaps already on the books
    var ev={}, base={};
    a.forEach(function(o){ var d2=c.offset_info[o].giveback; ev[o]=ctx.dyn.eval(c, ctx.p, d2, true); base[o]=ctx.dyn.eval(c, ctx.p, d2, false); });
    c._ev=ev; c._base=base;
    function worse(o){ return ev[o].score<base[o].score; }       // tighter ONLY because of swaps already made
    var ch=pk.chosen[ckey(c)], off=null;
    if(ch!=null && a.indexOf(ch)>=0) off=ch;
    else {
      // the engine's preferred week first, then the nearest; skip weeks made tighter by existing swaps
      var order=a.slice().sort(function(x,y){ return Math.abs(x-c.default_offset)-Math.abs(y-c.default_offset); }), i;
      for(i=0;i<order.length;i++) if(!worse(order[i])){ off=order[i]; break; }
      if(off===null){ off=order[0]; order.forEach(function(o){ if(ev[o].score>ev[off].score) off=o; }); }
    }
    c._off=off; c._gb=c.offset_info[off].giveback; c._worse=worse(off);
    ctx.dyn.apply(c, ctx.p, ev[off]);
    c.warn_absence_clash=S.leaveRoundFor(ctx.me, c._gb)?1:0;   // allowed, but on a part-day leave
    c.warn_retro=(ui.dateProposed && c._gb<ui.dateProposed)?1:0;
    c.warn_self_collision=0;                 // an allowed offset is never held by the absent teacher
  }

  function tags(c, ctx){
    var CONS=+STORE.data.settings.CONSECUTIVE_THRESHOLD, t=[], me=ctx.meShort, y=A.short(c.Yname);
    if(c.warn_absence_clash) t.push({t:'คืนในวันที่ลาบางช่วง', lv:'warn'});
    var mr=Math.max(c.runMeD1,c.runMeD2), yr=Math.max(c.runYD1,c.runYD2);
    if(mr>=CONS) t.push({t:me+' ติด '+mr+' คาบ', lv:'warn'});
    if(yr>=CONS) t.push({t:y+' ติด '+yr+' คาบ', lv:'warn'});
    if(c.overload_n>0) t.push({t:'ภาระเกินเกณฑ์', lv:'warn'});
    if(c._worse) t.push({t:'วันนั้นแน่นขึ้น (มีคาบแลกอยู่แล้ว)', lv:'warn'});
    if(c.warnMe) t.push({t:me+' งดประชุม', lv:'info'});
    if(c.warnY) t.push({t:y+' งดประชุม', lv:'info'});
    if(c.walk_total>0) t.push({t:'นักเรียนเปลี่ยนอาคาร'+(c.walk_x2?' ×2':''), lv:'info'});
    if(c.warn_retro) t.push({t:'ย้อนหลัง', lv:'info'});
    return t;
  }
  function caveats(c, ctx){
    var CONS=+STORE.data.settings.CONSECUTIVE_THRESHOLD, o=[], me=ctx.meShort, y=A.short(c.Yname);
    var d1=A.dMid(ctx.date), d2=A.dMid(c._gb);
    var x=(c._dyn&&c._dyn.extra)||{};
    if(x.me1>0) o.push(me+'มีคาบที่แลกมาลง'+d1+' อยู่แล้ว '+x.me1+' คาบ (นับรวมข้อเสนอและรออนุมัติ)');
    if(x.me2>0) o.push(me+'มีคาบที่แลกมาลง'+d2+' อยู่แล้ว '+x.me2+' คาบ (นับรวมข้อเสนอและรออนุมัติ)');
    if(x.y1>0) o.push(y+'มีคาบที่แลกมาลง'+d1+' อยู่แล้ว '+x.y1+' คาบ');
    if(x.y2>0) o.push(y+'มีคาบที่แลกมาลง'+d2+' อยู่แล้ว '+x.y2+' คาบ');
    if(c.warn_absence_clash) o.push(me+'ลาบางช่วงในวันสอนคืน ('+d2+') — ทำได้เพราะไม่ได้ลาคาบ '+c.per2+' แต่ควรตรวจว่ากลับมาสอนทัน');
    if(c.runMeD1>=CONS) o.push(me+'จะสอนติดกัน '+c.runMeD1+' คาบ ใน'+d1);
    if(c.runMeD2>=CONS) o.push(me+'จะสอนติดกัน '+c.runMeD2+' คาบ ใน'+d2+' (วันสอนคืน)');
    if(c.runYD1>=CONS) o.push(y+'จะสอนติดกัน '+c.runYD1+' คาบ ใน'+d1+' (วันที่มาสอนแทน)');
    if(c.runYD2>=CONS) o.push(y+'จะสอนติดกัน '+c.runYD2+' คาบ ใน'+d2);
    if(c.overload_n>0) o.push('หลังแลกมี '+c.overload_n+' วัน-ครู ที่สอนเกิน '+STORE.data.settings.DAY_OVERLOAD_THRESHOLD+' คาบต่อวัน');
    if(c.warnMe) o.push(me+'มีประชุมในคาบสอนคืน ('+d2+' คาบ '+c.per2+') — ต้องงดประชุม');
    if(c.warnY) o.push(y+'มีประชุมในคาบที่มาสอนแทน ('+d1+' คาบ '+ctx.per+') — ต้องงดประชุม');
    if(c.giveup_d>0) o.push('นักเรียน '+A.cls(ctx.G)+' ต้องเปลี่ยนอาคารเพิ่มใน'+d1+' (ห้อง '+c.R1+' → '+c.Yroom+')');
    if(c.giveback_d>0) o.push('นักเรียน '+A.cls(ctx.G)+' ต้องเปลี่ยนอาคารเพิ่มใน'+d2+' (ห้อง '+c.Yroom+' → '+c.R1+')');
    if(c.warn_retro) o.push('วันสอนคืนอยู่ก่อนวันที่เสนอ ('+A.dMid(ui.dateProposed)+') — เป็นการบันทึกย้อนหลัง');
    return o;
  }

  function swapEntry(c, ctx, giveAway){
    var off=giveAway?null:c._off, src=ctx.src;
    return { id:'log_'+Date.now()+'_'+c.idx, created_at:new Date().toISOString(), date_proposed:ui.dateProposed||'', status:'เสนอ',
      me_id:ctx.me, me_name:ctx.meName, day_give:ctx.day, per_give:String(ctx.per),
      subject_give:src.subject||'', group_give:ctx.G||'', room_give:c.R1||src.room||'', date_absent:ctx.date,
      kind: giveAway?'สอนแทน':'แลกคาบ',
      y_id:c.Yid, y_name:c.Yname, y_phone:S.phoneFor(c.Yid)||'',
      day_back: giveAway?'':c.day2, per_back: giveAway?'':String(c.per2),
      y_sub: giveAway?'':(c.Ysub||''), y_room: giveAway?'':(c.Yroom||''), room_back: giveAway?'':(c.Yroom||''),
      date_back: giveAway?'':c._gb, week_offset:off,
      score: giveAway?null:c.SCORE,
      impact_tag: giveAway?'ยกคาบให้ (ไม่รับคืน)':(S.compactItems(c).slice(0,1)[0]||'—'),
      warnings: giveAway?[]:S.compactItems(c) };
  }
  function subEntry(s, ctx){
    var src=ctx.src;
    return { id:'log_'+Date.now()+'_s', created_at:new Date().toISOString(), date_proposed:ui.dateProposed||'', status:'เสนอ',
      me_id:ctx.me, me_name:ctx.meName, day_give:ctx.day, per_give:String(ctx.per),
      subject_give:src.subject||'', group_give:src.group||'', room_give:src.room||'', date_absent:ctx.date,
      kind:'สอนแทน', y_id:s.Yid, y_name:s.Yname, y_phone:S.phoneFor(s.Yid)||'',
      day_back:'', per_back:'', y_sub:'', y_room:'', room_back:'', date_back:'', week_offset:null,
      score:null, impact_tag:'ยกคาบให้ (ไม่รับคืน)', warnings:[] };
  }

  /* สอนแทน (no give-back): anyone free in that slot on that date. This is the
     one-way path the two-way search cannot reach (audit F07). Uses the same
     free() rule and the same ledger as the swap search. */
  function findSubs(ctx){
    var eng=A.eng(), st=STORE.data.settings, L=S.buildLedger(A.log()), self=ctx.me+'|'+ctx.date+'|'+ctx.per;
    var CONS=+st.CONSECUTIVE_THRESHOLD, OT=+st.DAY_OVERLOAD_THRESHOLD, p=+ctx.per;
    var lunchP = ctx.src.level==='junior' ? +st.LUNCH_JUNIOR_PERIOD : +st.LUNCH_SENIOR_PERIOD;
    var info=Object.create(null), dept=S.deptOf(ctx.src.subject), sets=S.deptSets(eng.rows), grade=S.gradeOf(ctx.G), log=A.log();
    eng.rows.forEach(function(d){
      var t=info[d.teacher_id]||(info[d.teacher_id]={wk:0, dc:0, grp:false, subj:false, grade:false});
      if(d.status==='NON_TEACHING') return;
      t.wk++; if(d.day===ctx.day) t.dc++;
      if(d.group===ctx.G) t.grp=true;
      else if(d.subject && d.subject===ctx.src.subject) t.subj=true;
      if(grade && S.gradeOf(d.group)===grade) t.grade=true;
    });
    var out=[];
    A.teachers().forEach(function(t){
      if(t.id===ctx.me) return;
      var f=eng.free(t.id, ctx.day, p); if(!f.ok) return;
      if(L.busyAt(t.id, ctx.date, String(p), self).length || S.onLeave(t.id, ctx.date, p)) return;
      var i=info[t.id]||{wk:0,dc:0}, hy={}; hy[t.id+'|'+ctx.date+'|'+p]=1;
      var bef=ctx.dyn.day(t.id, ctx.date, lunchP, null, true), aft=ctx.dyn.day(t.id, ctx.date, lunchP, hy, true);   // counts swaps already on the books
      var wk=ctx.dyn.week(t.id, ctx.date, true); wk.extra=wk.count-i.wk;
      var ds=sets[t.id]||{}, lunch=(eng.displayLunch(t.id, ctx.day)===p);
      var recent=S.recentCovers(log, t.id, ctx.date, st.SUB_RECENT_DAYS);
      var sc=S.subScore(st, {dayBefore:bef, dayAfter:aft, weekAfter:wk.count+1, sameClass:!!i.grp, sameSubject:!!i.subj, sameGrade:!!i.grade,
        sameDept:!!(dept && ds[dept]), recent:recent, meeting:!!f.warn, lunch:lunch});
      out.push({Yid:t.id, Yname:t.name, weekly:wk.count, wk:wk, dc:bef.count, grp:!!i.grp, subj:!!i.subj, grade:!!i.grade && !i.grp, recent:recent,
        dept:!!(dept && ds[dept]), depts:ds, meet:f.warn,
        lunch:lunch, run:aft.run, over:(aft.count>OT), long:(aft.run>=CONS), extra:bef.count-ctx.dyn.baseCount(t.id, ctx.date),
        SCORE:sc.score, parts:sc.parts});
    });
    out.sort(function(a,b){ return (b.SCORE-a.SCORE) || (a.dc-b.dc) || (a.weekly-b.weekly) || (a.Yid<b.Yid?-1:1); });
    out.forEach(function(s,i){ s.rank=i+1; });
    return out;
  }
  function subTags(s){
    var t=[];
    if(s.grp) t.push({t:'สอนห้องนี้อยู่แล้ว', lv:'good'});
    if(s.subj) t.push({t:'สอนวิชานี้ห้องอื่น', lv:'good'});
    else if(s.grade) t.push({t:'สอนชั้นนี้', lv:'good'});
    if(s.dept) t.push({t:'กลุ่มสาระเดียวกัน', lv:'good'});
    if(s.recent) t.push({t:'สอนแทนไปแล้ว '+s.recent+' ครั้งช่วงนี้', lv:'info'});
    if(s.meet) t.push({t:'ต้องงดประชุม', lv:'info'});
    if(s.lunch) t.push({t:'ตรงพักกลางวัน', lv:'warn'});
    if(s.long) t.push({t:'ติด '+s.run+' คาบ', lv:'warn'});
    if(s.over) t.push({t:'ภาระเกินเกณฑ์', lv:'warn'});
    if(s.extra>0) t.push({t:'มีคาบแลกมาลงวันนั้นแล้ว '+s.extra+' คาบ', lv:'info'});
    return t;
  }
  var LV={good:'ok', info:'', warn:'warn', bad:'bad'};
  function tagHTML(ts){ return A.notes(ts.map(function(x){ return {t:x.t, lv:LV[x.lv]}; })); }
  function scoreCell(rank, score, band){
    return '<td class="num score-cell" title="คะแนนจัดอันดับ '+score+' (ใช้เรียงลำดับเท่านั้น ไม่ใช่เปอร์เซ็นต์)"><span class="rank-num">#'+rank+'</span>'+
      '<span class="score-val"><i class="score-dot '+band+'"></i>'+score+'</span></td>';
  }

  /* ---------- detail panels ---------- */
  // One day of the group's route around the swapped period: what the students
  // do normally vs after the swap, and a plain verdict.
  function endBlock(title, p, prev, before, after, next, delta){
    function room(r, edge){ if(!r) return '<td class="none">'+edge+'</td>'; var x=S.buildingOf(r);
      return '<td><b>ห้อง '+h(r)+'</b>'+(x?'<span>อาคาร '+h(x)+'</span>':'')+'</td>'; }
    var verdict = delta>0 ? '<p class="wv bad">'+icon('warn')+'นักเรียนต้องเดินข้ามอาคารเพิ่ม '+delta+' ครั้ง</p>'
                : delta<0 ? '<p class="wv good">'+icon('check')+'นักเรียนเดินข้ามอาคารน้อยลง '+(-delta)+' ครั้ง</p>'
                          : '<p class="wv">'+(before===after?'เรียนห้องเดิม ไม่มีอะไรเปลี่ยน':'เปลี่ยนห้อง แต่ไม่ต้องข้ามอาคารเพิ่ม')+'</p>';
    if(before===after) return '<div class="walk"><h4>'+h(title)+' · คาบ '+p+'</h4>'+verdict+'</div>';
    var a=room(prev,'ไม่มีคาบติดกัน'), z=room(next,'ไม่มีคาบติดกัน');
    return '<div class="walk"><h4>'+h(title)+' · คาบ '+p+'</h4>'+
      '<table class="walk-t"><thead><tr><th></th><th>คาบก่อนหน้า</th><th>คาบ '+p+'</th><th>คาบถัดไป</th></tr></thead><tbody>'+
      '<tr><th>ปกติ</th>'+a+room(before,'')+z+'</tr>'+
      '<tr class="after"><th>หลังแลก</th>'+a+room(after,'').replace('<td>','<td class="chg">')+z+'</tr></tbody></table>'+verdict+'</div>';
  }
  function receipt(c){
    var st=STORE.data.settings, B=+st.WORKLOAD_WEEKLY_BASELINE;
    var ov=-(+st.DAY_OVERLOAD_PENALTY)*c.overload_n, co=-(+st.CONSECUTIVE_PENALTY)*c.overrun_n;
    function r(l,v,n){ return '<tr><td>'+h(l)+'</td><td class="num">'+(v>=0?'+':'')+v+'</td><td class="muted">'+h(n)+'</td></tr>'; }
    return '<table class="receipt"><tr><td>คะแนนเริ่มต้น</td><td class="num">'+(+st.BASE_SCORE)+'</td><td class="muted">ค่าตั้งต้นของทุกคู่</td></tr>'+
      r('ภาระสอนของครูสอนแทน สัปดาห์ '+A.span(c._dyn.yWeek.start, S.ttAddDays(c._dyn.yWeek.start,4)), c.wk_term, 'สอน '+c._dyn.yWeek.count+' → '+c.Y_weekly+' คาบ'+(c._dyn.yWeek.extra?' (รวมแลกแล้ว '+(c._dyn.yWeek.extra>0?'+':'')+c._dyn.yWeek.extra+')':'')+' เทียบเกณฑ์ '+B)+
      r('สอนเกินต่อวัน', ov, c.overload_n+' วัน-ครู × '+(+st.DAY_OVERLOAD_PENALTY))+
      r('สอนติดกันยาว', co, c.overrun_n+' วัน-ครู × '+(+st.CONSECUTIVE_PENALTY))+
      r('การเดินของนักเรียน', c.walk_term, 'ข้ามอาคารสุทธิ '+(c.walk_total>=0?'+':'')+c.walk_total)+
      '<tr class="total"><td>คะแนนจัดอันดับ</td><td class="num">'+c.SCORE+'</td><td class="muted">ใช้เรียงลำดับเท่านั้น ไม่ใช่เปอร์เซ็นต์</td></tr></table>';
  }
  // the give-back week selector: one hairline strip, the chosen week filled
  function weekChips(c, ctx){
    var out='', offs=[], today=S.todayISO();
    for(var o=-S.WEEK_SPAN; o<=S.WEEK_SPAN; o++) if(c.offset_info[o] && inSem(c.offset_info[o].giveback)) offs.push(o);
    // weeks already gone are folded away, except the chosen one, and unless there is nothing else
    var gone=offs.filter(function(o){ return c.offset_info[o].giveback<today && o!==c._off; });
    if(gone.length===offs.length || gone.length+1===offs.length && c._gb<today) gone=[];
    offs.forEach(function(off){
      if(!pk.past && gone.indexOf(off)>=0) return;
      var i=c.offset_info[off];
      var ok=c._allowed.indexOf(off)>=0, why=i.blocked?(i.hold==='soft'?'มีข้อเสนออื่นจองไว้':'ติดคิวที่อนุมัติแล้ว'):closedAt(i, c, ctx);
      var tight=ok && c._ev && c._ev[off].score<c._base[off].score, drop=tight?(c._base[off].score-c._ev[off].score):0;
      if(tight) why='วันนั้นมีคาบแลกมาลงแล้ว คะแนนลดลง '+drop;
      var sc=ok && c._ev ? '<span class="wk-sc">คะแนน '+c._ev[off].score+'</span>' : '';
      out+='<button class="wk-btn'+(off===c._off?' on':'')+(tight?' tight':'')+'" data-act="wkPick" data-key="'+h(ckey(c))+'" data-off="'+off+'"'+(ok?'':' disabled')+
        (off===c._off?' aria-pressed="true"':'')+(why?' title="'+h(why)+'"':'')+'><span class="wk-date">'+h(A.dShort(i.giveback))+'</span><span class="wk-rel">'+h(ok?(wkLabel(off)+(tight?' · แน่นขึ้น':'')):why)+'</span>'+sc+'</button>';
    });
    return '<div class="wk-strip">'+out+'</div>'+
      (gone.length?'<button class="btn btn-sm btn-ghost wk-past" data-act="wkPast" aria-expanded="'+!!pk.past+'">'+(pk.past?'ซ่อนสัปดาห์ที่ผ่านมาแล้ว':'แสดงสัปดาห์ที่ผ่านมาแล้ว ('+gone.length+')')+'</button>':'')+
      (S.holidaysOf().length?'':'<p class="hint">ยังไม่ได้ใส่วันหยุดของภาคเรียนนี้ ตรวจเองก่อนว่าวันคืนไม่ตรงวันหยุด — <a href="#data/hol">ใส่วันหยุด</a></p>');
  }
  // one table for the load impact: both teachers, the two days, and the scored / shown week
  function impactTable(c, ctx){
    var b=c._dyn.before, a=c._dyn.after, x=c._dyn.extra, y=c._dyn.yWeek, m=c._dyn.meWeek, more=(x.me1>0||x.me2>0||x.y1>0||x.y2>0), same=(y.start===m.start);
    function cell(bc,ac,ex){ return '<td class="mono">'+bc+' → <b class="'+(ac>bc?'delta-up':(ac<bc?'delta-dn':''))+'">'+ac+'</b>'+(ex>0?'<span class="sub">แลกมาลงแล้ว '+ex+'</span>':'')+'</td>'; }
    function wk(w, note){ return '<td class="mono">'+w.count+' → <b class="'+(w.after>w.count?'delta-up':(w.after<w.count?'delta-dn':''))+'">'+w.after+'</b><span class="sub">'+h(A.span(w.start, S.ttAddDays(w.start,4)))+' · '+h(note)+'</span></td>'; }
    return '<table class="mini-tbl"><thead><tr><th></th><th>วันลา <span class="mono">'+h(A.dShort(ctx.date))+'</span></th><th>วันคืน <span class="mono">'+h(A.dShort(c._gb))+'</span></th><th>ทั้งสัปดาห์</th></tr></thead><tbody>'+
      '<tr><th>'+h(A.short(c.Yname))+'</th>'+cell(b.y1.count, a.y1.count, x.y1)+cell(b.y2.count, a.y2.count, x.y2)+wk(y,'ใช้คิดคะแนน')+'</tr>'+
      '<tr><th>'+h(ctx.meShort)+'</th>'+cell(b.me1.count, a.me1.count, x.me1)+cell(b.me2.count, a.me2.count, x.me2)+wk(m,'แสดงให้ทราบ')+'</tr></tbody></table>'+
      '<p class="hint">หน่วยเป็นคาบ · '+(same?'คืนในสัปดาห์เดียวกัน ภาระรายสัปดาห์ของทั้งสองคนเท่าเดิม':'คืนคนละสัปดาห์ ครูสอนแทนสอนเพิ่ม 1 คาบในสัปดาห์ที่มาแทน และคุณสอนเพิ่ม 1 คาบในสัปดาห์ที่ไปสอนคืน')+
      (more?' · ตัวเลข “ก่อน” นับรวมคาบที่แลกมาลงไว้แล้ว (ข้อเสนอ รออนุมัติ และอนุมัติแล้ว)':'')+'</p>';
  }
  // wk = {start, count, extra}: the teacher's load in the week of the absence, swaps included
  function detHead(name, id, wk, score){
    var ex=wk.extra?' (ปกติ '+(wk.count-wk.extra)+', แลกแล้ว '+(wk.extra>0?'+':'')+wk.extra+')':'';
    return '<header class="insp-head"><div><h2>'+h(name)+'</h2><p class="insp-meta"><span class="mono">รหัส '+h(id)+'</span>'+A.phoneLink(S.phoneFor(id))+'</p>'+
      '<p class="insp-meta"><span>สัปดาห์ '+h(A.span(wk.start, S.ttAddDays(wk.start,4)))+' สอน <span class="mono">'+wk.count+'</span> คาบ'+h(ex)+'</span></p></div>'+
      '<div class="insp-score"><span class="mono">'+score+'</span><span>คะแนน</span></div></header>';
  }
  function changeList(lines){
    return '<div class="swap-steps">'+lines.map(function(l){
      return '<div class="swap-step"><span class="swap-when">'+h(A.dMid(l.date))+'<br>คาบ '+h(A.pad2(l.per))+'</span><span class="swap-desc"><strong>'+h(l.text)+'</strong><span>'+h(l.sub)+'</span></span></div>'; }).join('')+'</div>';
  }
  function cavList(cv){ return cv.length?'<ul class="cav">'+cv.map(function(t){ return '<li>'+icon('warn')+'<span>'+h(t)+'</span></li>'; }).join('')+'</ul>':'<p class="okline">'+icon('check')+'ไม่มีข้อควรระวัง</p>'; }
  // the sticky action footer of the inspector
  function stepNo(n){ return '<span class="step-n">'+n+'</span>'; }
  function saveBar(ctx, entry, giveAway){
    var ro=A.readOnly(), t=ctx.taken, lock=ro||(t && !A.canEdit(t));
    function same(e){ return !!t && A.sameDeal(e, t); }
    var off=function(e){ return (lock||same(e))?' disabled':''; };
    return (ro?'<p class="insp-foot-note bad">'+h(S.readOnlyText())+'</p>':(lock?'<p class="insp-foot-note bad">รายการนี้ผ่านไปแล้ว แก้ไขไม่ได้</p>':''))+
      '<div class="insp-foot-row"><button class="btn btn-primary btn-lg" data-act="candSave"'+off(entry)+'>'+stepNo(pk.mode==='swap'?3:2)+(t?'บันทึกการแก้ไข':'บันทึกเป็นข้อเสนอ')+'</button>'+
      '<button class="btn" data-act="candSim">'+icon('eye')+'ดูตารางจำลอง</button></div>'+
      (giveAway?'<button class="btn btn-sm btn-ghost insp-ga" data-act="candSave" data-ga="1"'+off(giveAway)+'>บันทึกแบบยกคาบให้ ไม่รับคืน</button>':'')+
      '<p class="insp-foot-note">'+(!t?'บันทึกเป็นสถานะ “เสนอ” เพื่อจองคาบไว้คุยกัน — ยังไม่ใช่การอนุมัติ แก้ไขและยกเลิกได้เสมอ'
        :same(entry)?'นี่คือตัวเลือกที่บันทึกไว้ตอนนี้ — เลือกครู วัน หรือแบบอื่นเพื่อเปลี่ยน'
        :'แทนที่รายการเดิมในครั้งเดียว'+(t.status==='เสนอ'?'':' และสถานะจะกลับจาก “'+h(t.status)+'” เป็น “เสนอ”'))+'</p>';
  }
  function swapDetail(c, ctx){
    var lines=A.entryLines(swapEntry(c, ctx, false)), cv=caveats(c, ctx), raw=c.seq_row||{};
    return {body:detHead(c.Yname, c.Yid, c._dyn.yWeek, c.SCORE)+
      '<section class="insp-sec"><h3><b>'+stepNo(2)+'เลือกวันสอนคืน</b> <span>วัน'+h(c.day2)+' คาบ '+h(c.per2)+'</span></h3>'+weekChips(c, ctx)+'</section>'+
      '<section class="insp-sec"><h3>สิ่งที่จะเปลี่ยน</h3>'+changeList(lines)+'</section>'+
      '<section class="insp-sec"><h3>ผลกระทบภาระสอน</h3>'+impactTable(c, ctx)+'</section>'+
      '<section class="insp-sec"><h3>ข้อควรรู้ก่อนตกลง</h3>'+cavList(cv)+'</section>'+
      '<details class="insp-details"><summary>การเดินเปลี่ยนห้องของนักเรียน</summary><div class="walks">'+
        endBlock(A.dShort(ctx.date)+' (วันที่ลา)', +ctx.per, c.prev_u, c.R1, c.Yroom, c.next_u, c.giveup_d)+
        endBlock(A.dShort(c._gb)+' (วันสอนคืน)', +c.per2, c.prev_b, c.Yroom, c.R1, c.next_b, c.giveback_d)+'</div></details>'+
      '<details class="insp-details"><summary>ที่มาของคะแนนจัดอันดับ ('+c.SCORE+')</summary>'+receipt(c)+'</details>'+
      '<details class="insp-details"><summary>ข้อมูลดิบของคาบที่รับคืน</summary><dl class="kv"><dt>raw_cell</dt><dd class="mono">'+h(raw.raw_cell||'—')+'</dd><dt>audit_note</dt><dd>'+h(raw.audit_note||'—')+'</dd></dl></details>',
      foot:saveBar(ctx, swapEntry(c, ctx, false), swapEntry(c, ctx, true))};
  }
  function subDetail(s, ctx){
    var l=A.entryLines(subEntry(s, ctx))[0], cv=[], y=A.short(s.Yname);
    if(s.meet) cv.push(y+'มีประชุมในคาบนี้ — ต้องงดประชุม');
    if(s.lunch) cv.push('คาบนี้เป็นช่วงพักกลางวันตามปกติของ'+y);
    if(s.long) cv.push(y+'จะสอนติดกัน '+s.run+' คาบในวันนั้น');
    if(s.over) cv.push(y+'จะสอนเกิน '+STORE.data.settings.DAY_OVERLOAD_THRESHOLD+' คาบในวันนั้น');
    return {body:detHead(s.Yname, s.Yid, s.wk, s.SCORE)+
      '<section class="insp-sec"><h3>สิ่งที่จะเปลี่ยน</h3>'+changeList([l])+'</section>'+
      '<section class="insp-sec"><h3>ผลกระทบภาระสอน</h3><table class="mini-tbl"><thead><tr><th></th><th>วันลา <span class="mono">'+h(A.dShort(ctx.date))+'</span></th><th>ทั้งสัปดาห์</th></tr></thead><tbody>'+
        '<tr><th>'+h(y)+'</th><td>'+A.capBars(s.dc, s.dc+1)+'</td><td class="mono">'+s.weekly+' → <b class="delta-up">'+(s.weekly+1)+'</b></td></tr></tbody></table>'+
        '<p class="hint">'+(s.grp?'สอน '+h(A.cls(ctx.G))+' อยู่แล้ว':'ไม่ได้สอน '+h(A.cls(ctx.G))+' ตามปกติ')+(s.dept?' · สอนกลุ่มสาระเดียวกัน':'')+'</p></section>'+
      '<section class="insp-sec"><h3>ข้อควรรู้ก่อนตกลง</h3>'+cavList(cv)+'</section>'+
      '<details class="insp-details"><summary>ที่มาของคะแนนจัดอันดับ ('+s.SCORE+')</summary>'+subReceipt(s)+'</details>',
      foot:saveBar(ctx, subEntry(s, ctx), null)};
  }
  function subReceipt(s){
    return '<table class="receipt">'+s.parts.map(function(x,i){
      return '<tr><td>'+h(x.label)+'</td><td class="num">'+(i&&x.value>=0?'+':'')+x.value+'</td><td class="muted">'+h(x.note)+'</td></tr>'; }).join('')+
      '<tr class="total"><td>คะแนนจัดอันดับ</td><td class="num">'+s.SCORE+'</td><td class="muted">ปรับน้ำหนักได้ที่ ข้อมูล › การจัดอันดับ</td></tr></table>';
  }
  // subject-group filter for "สอนแทน ไม่ต้องคืน": narrows the list, never locks it (a name search looks through everyone)
  A.subDeptOptions=function(cur, lessonDept, perPeriod){
    var have={}; A.eng().rows.forEach(function(r){ var d=S.deptOf(r.subject); if(d && r.status!=='NON_TEACHING') have[d]=1; });
    var o='<option value="all"'+(cur==='all'?' selected':'')+'>ทุกกลุ่มสาระ</option>';
    if(lessonDept) o+='<option value="lesson"'+(cur==='lesson'?' selected':'')+'>กลุ่มสาระเดียวกับวิชาที่ลา ('+h(S.deptName(lessonDept))+')</option>';
    else if(perPeriod) o+='<option value="lesson"'+(cur==='lesson'?' selected':'')+'>กลุ่มสาระเดียวกับวิชาของแต่ละคาบ</option>';
    S.DEPTS.concat(Object.keys(have).filter(function(k){ return !S.DEPTS.some(function(d){ return d.key===k; }); }).map(function(k){ return {key:k}; }))
      .forEach(function(d){ if(have[d.key]) o+='<option value="'+h(d.key)+'"'+(cur===d.key?' selected':'')+'>'+h(S.deptName(d.key))+'</option>'; });
    return o;
  };

  /* ---------- page ---------- */
  A.pages.pick={
    nav:'plan',
    render:function(args){
      var date=args[0], per=args[1], eng=A.eng();
      if(!eng || !ui.meId || !date || !per) return '<p class="empty">ยังไม่ได้เลือกคาบ — <a href="#plan">กลับไปหน้าแผน</a></p>';
      A.ensureContext();
      var taken=A.entryAt(ui.meId, date, per).entry, slot=[ui.meId, date, per, args[2]||'', taken?taken.id:''].join('|');
      pk.fresh=pk.slot!==slot;
      if(pk.fresh){ pk.slot=slot; pk.sel=null; pk.chosen={}; pk.past=false; pk.q=''; pk.sort='rank'; pk.mode=(args[2]==='sub' || (taken && S.isSubOnly(taken)))?'sub':'swap';
        if(taken && !S.isSubOnly(taken)) pk.chosen[savedKey(taken)]=savedWeek(taken);
        if(taken && pk.mode==='sub') pk.dept='all'; }   // a filter must not hide the saved teacher
      // first choice shown: the saved one when it is in the list, else the top of the list
      function firstSel(list){ var k=taken?savedKey(taken):''; return ckey(list.filter(function(x){ return ckey(x)===k; })[0]||list[0]); }
      var day=S.weekdayThai(date), me=ui.meId, meName=A.tName(me);
      var res=eng.search(me, day, String(per), {dateAbsent:date, preference:ui.pref, dateProposed:ui.dateProposed});
      var back=taken&&from?'<button class="btn btn-sm btn-ghost backbtn" data-act="editBack">'+icon('back')+'ไม่แก้แล้ว</button>'
        :'<a class="btn btn-sm btn-ghost backbtn" href="#plan">'+icon('back')+'กลับไปแผน</a>';
      if(res.valid!=='VALID')
        return '<a class="backlink" href="#plan">'+icon('back')+'กลับไปแผน</a><header class="page-head"><div><h1>หาคนแทน</h1><p>'+h(A.dLong(date))+' · คาบ '+h(per)+'</p></div></header>'+
          '<div class="banner warn">'+icon('warn')+'<div><b>คาบนี้หาคนแทนด้วยโปรแกรมไม่ได้</b><p>'+h(res.message||'ไม่ใช่คาบสอนที่แลกได้')+'</p></div></div>';
      var hol=S.holidayOn(date);
      if(hol) return '<a class="backlink" href="#plan">'+icon('back')+'กลับไปแผน</a><header class="page-head"><div><h1>หาคนแทน</h1><p>'+h(A.dLong(date))+' · คาบ '+h(per)+'</p></div></header>'+
        '<div class="banner info"><div><b>วันนี้เป็นวันหยุด: '+h(hol.name)+'</b><p>ไม่มีการสอน จึงไม่ต้องหาคนแทน'+(taken?' — คาบนี้มีรายการจัดไว้แล้ว <a href="'+A.packetHref(taken)+'">เปิดเพื่อยกเลิก</a>':'')+' · <a href="#data/hol">แก้รายการวันหยุด</a></p></div></div>';
      A.bleed=true;
      var src=res.source;
      var ctx=cur={me:me, meName:meName, meShort:A.short(meName), date:date, day:day, per:String(per), src:src, G:res.G, taken:taken, list:[], subs:[],
        dyn:new S.Dyn(eng, A.log(), me+'|'+date+'|'+per), p:{me:me, date1:date, per1:String(per), lunchP:res.lunch_p}};

      function nowTag(x){ return taken && ckey(x)===savedKey(taken) ? '<span class="cand-now">ที่บันทึกไว้</span>' : ''; }
      var q=pk.q.trim().toLowerCase(), table, detail=null, n=0, hidden=0, foot='';
      if(pk.mode==='swap'){
        var cs=res.candidates.slice();
        cs.forEach(function(c){ settle(c, ctx); });
        hidden=cs.filter(function(c){ return c._off===null; }).length;
        cs=cs.filter(function(c){ return c._off!==null; });
        n=cs.length;
        // the engine ranked on the plain timetable; rank again on what each week really looks like
        cs.slice().sort(function(a,b){
          if(b.SCORE!==a.SCORE) return b.SCORE-a.SCORE;
          var da=S.DAYN[a.day2], db=S.DAYN[b.day2]; if(da!==db) return da-db;
          var pa=+a.per2, pb=+b.per2; if(pa!==pb) return pa-pb;
          return a.Yid<b.Yid?-1:(a.Yid>b.Yid?1:0); }).forEach(function(c,i){ c.rank=i+1; });
        if(q) cs=cs.filter(function(c){ return (c.Yid+' '+c.Yname).toLowerCase().indexOf(q)>=0; });
        if(pk.sort==='date') cs.sort(function(a,b){ return a._gb<b._gb?-1:(a._gb>b._gb?1:(+a.per2)-(+b.per2)); });
        else if(pk.sort==='name') cs.sort(function(a,b){ return a.Yname.localeCompare(b.Yname,'th') || (a._gb<b._gb?-1:1); });
        else cs.sort(function(a,b){ return a.rank-b.rank; });
        ctx.list=cs;
        if(pk.sel===null && cs.length) pk.sel=firstSel(cs);
        var GMIN=+STORE.data.settings.SCORE_COLOR_GREEN_MIN, YMIN=+STORE.data.settings.SCORE_COLOR_YELLOW_MIN;
        table='<table class="cand-tbl"><thead><tr><th>'+stepNo(1)+'เลือกครูสอนแทน</th><th>วันสอนคืน</th><th>ภาระวันลา</th><th>ข้อควรรู้</th><th class="num" title="คะแนนจัดอันดับ ไม่ใช่เปอร์เซ็นต์">อันดับ · คะแนน</th></tr></thead><tbody>'+
          cs.map(function(c){
            var on=(ckey(c)===pk.sel), band=c.SCORE>=GMIN?'g':(c.SCORE>=YMIN?'y':'r'), y1=c._dyn;
            return '<tr class="'+(on?'on':'')+'" data-act="candSel" data-key="'+h(ckey(c))+'" tabindex="0"'+(on?' aria-selected="true"':'')+'>'+
              '<td><span class="cand-name">'+h(c.Yname)+'</span>'+nowTag(c)+'<span class="cand-sub"><span class="mono">'+h(c.Yid)+'</span> · '+h(c.Ysub||'—')+'</span></td>'+
              '<td><span class="cand-when"><span class="mono">'+h(A.dShort(c._gb))+'</span> · คาบ <span class="mono">'+h(A.pad2(c.per2))+'</span></span><span class="cand-sub">'+h(wkLabel(c._off))+' · ห้อง '+h(c.Yroom||'—')+'</span></td>'+
              '<td>'+A.capBars(y1.before.y1.count, y1.after.y1.count)+'</td>'+
              '<td class="tags">'+tagHTML(tags(c, ctx))+'</td>'+
              scoreCell(c.rank, c.SCORE, band)+'</tr>';
          }).join('')+'</tbody></table>';
        if(!cs.length) table=n?'<p class="empty pad">ไม่พบชื่อที่ค้นหา</p>':
          '<div class="banner warn">'+icon('warn')+'<div><b>ไม่พบครูสอนแทนที่แลกกันแบบสอนคืนได้</b><p>ครูที่สอน '+h(A.cls(res.G))+' ไม่ว่างในคาบนี้ หรือคาบที่เขาสอนตรงกับเวลาที่ผู้ลาไม่ว่าง ลองดู “สอนแทน ไม่ต้องคืน” หรือบันทึกคนนอกสอนแทน</p></div></div>';
        var sel=cs.filter(function(c){ return ckey(c)===pk.sel; })[0];
        detail=sel?swapDetail(sel, ctx):null;
      } else {
        var ss=findSubs(ctx); n=ss.length;
        var lessonDept=S.deptOf(src.subject), want=pk.dept==='lesson'?lessonDept:pk.dept, filtered=0;
        if(q) ss=ss.filter(function(s){ return (s.Yid+' '+s.Yname).toLowerCase().indexOf(q)>=0; });
        else if(want && want!=='all'){ var all=ss.length; ss=ss.filter(function(s){ return !!s.depts[want]; }); filtered=all-ss.length; }
        if(pk.sort==='name') ss.sort(function(a,b){ return a.Yname.localeCompare(b.Yname,'th'); });
        ctx.subs=ss;
        if(pk.sel===null && ss.length) pk.sel=firstSel(ss);
        var GM=+STORE.data.settings.SCORE_COLOR_GREEN_MIN, YM=+STORE.data.settings.SCORE_COLOR_YELLOW_MIN;
        table='<table class="cand-tbl"><thead><tr><th>'+stepNo(1)+'เลือกครูที่ว่างคาบนี้</th><th>ภาระวันลา</th><th>สัปดาห์นี้</th><th>ข้อควรรู้</th><th class="num" title="คะแนนจัดอันดับ ไม่ใช่เปอร์เซ็นต์">อันดับ · คะแนน</th></tr></thead><tbody>'+
          ss.slice(0,120).map(function(s){
            var band=s.SCORE>=GM?'g':(s.SCORE>=YM?'y':'r'), on=ckey(s)===pk.sel;
            return '<tr class="'+(on?'on':'')+'" data-act="candSel" data-key="'+h(ckey(s))+'" tabindex="0"'+(on?' aria-selected="true"':'')+'>'+
              '<td><span class="cand-name">'+h(s.Yname)+'</span>'+nowTag(s)+'<span class="cand-sub mono">'+h(s.Yid)+'</span></td><td>'+A.capBars(s.dc, s.dc+1)+'</td>'+
              '<td class="mono">'+s.weekly+' → '+(s.weekly+1)+' คาบ</td>'+
              '<td class="tags">'+tagHTML(subTags(s))+'</td>'+scoreCell(s.rank, s.SCORE, band)+'</tr>'; }).join('')+'</tbody></table>'+
          (ss.length>120?'<p class="muted sm pad">แสดง 120 คนแรก — พิมพ์ชื่อเพื่อค้นหา</p>':'')+
          (filtered?'<p class="muted sm pad">ซ่อน '+filtered+' คนจากกลุ่มสาระอื่น — พิมพ์ชื่อเพื่อค้นจากครูทุกคน หรือเลือก “ทุกกลุ่มสาระ”</p>':'');
        if(!ss.length) table='<p class="empty pad">'+(q?'ไม่พบชื่อที่ค้นหา':(filtered?'ไม่มีครูในกลุ่มสาระนี้ที่ว่าง — เลือก “ทุกกลุ่มสาระ” หรือพิมพ์ชื่อครู':'ไม่มีครูที่ว่างในคาบนี้'))+'</p>';
        var ssel=ss.filter(function(s){ return ckey(s)===pk.sel; })[0];
        detail=ssel?subDetail(ssel, ctx):null;
      }
      var spec='<span class="slot-spec"><span class="mono">'+h(A.dMid(date))+' · คาบ '+h(A.pad2(per))+'</span><span><strong>'+h(src.subject||'—')+'</strong> '+h(A.cls(src.group))+'</span><span>ห้อง '+h(src.room||'—')+'</span></span>';
      var count='<span class="pick-count">'+(pk.mode==='swap'
        ? 'พบ <b class="mono">'+n+'</b> ตัวเลือก · ทุกคนสอน '+h(A.cls(res.G))+' และว่างตรงกันทั้งสองคาบ'+(hidden?' · ซ่อน '+hidden+' ที่ติดวันลา วันหยุด หรือไม่มีวันคืนที่ใช้ได้':'')
        : 'พบ <b class="mono">'+n+'</b> คนที่ว่างคาบนี้ · ไม่ต้องมีคาบแลกคืน')+'</span>';
      var opts=pk.mode==='swap'?'<details class="opts"><summary>'+icon('edit')+'ตัวเลือกขั้นสูง</summary><div class="opts-pop">'+
        '<label class="fld"><span>ให้เสนอวันสอนคืนไปทาง</span><select class="sel" data-chg="pkPref">'+['อนาคต','อดีต','ใกล้ที่สุด'].map(function(p){ return '<option'+(p===ui.pref?' selected':'')+'>'+p+'</option>'; }).join('')+'</select></label>'+
        '<label class="fld"><span>วันที่เสนอ (ใช้เตือนการบันทึกย้อนหลัง)</span><input type="date" class="inp" data-chg="pkProposed" value="'+h(ui.dateProposed)+'"></label></div></details>':'';
      var tools='<div class="pick-tools"><div class="seg">'+
          '<label><input type="radio" name="pkMode" value="swap" data-chg="pkMode"'+(pk.mode==='swap'?' checked':'')+'><span>แลกคาบ (มีสอนคืน)</span></label>'+
          '<label><input type="radio" name="pkMode" value="sub" data-chg="pkMode"'+(pk.mode==='sub'?' checked':'')+'><span>สอนแทน ไม่ต้องคืน</span></label></div>'+
        '<button class="btn btn-sm" data-act="extOpen" data-date="'+h(date)+'" data-per="'+h(per)+'"'+((A.readOnly()||(taken&&!A.canEdit(taken)))?' disabled':'')+'>'+icon(taken&&S.isExternalSub(taken)?'edit':'plus')+(taken&&S.isExternalSub(taken)?'แก้ชื่อคนนอก':'คนนอกสอนแทน')+'</button>'+
        '<span class="spacer"></span>'+
        (pk.mode==='sub'?'<select class="sel" data-chg="pkDept" aria-label="กลุ่มสาระ">'+A.subDeptOptions(pk.dept, S.deptOf(src.subject))+'</select>':'')+
        '<label class="search">'+icon('search')+'<input id="pkQ" class="inp" type="search" placeholder="ค้นชื่อหรือรหัสครู" value="'+h(pk.q)+'" data-inp="pkQ" aria-label="ค้นชื่อครู"></label>'+
        '<select class="sel" data-chg="pkSort" aria-label="เรียงตาม">'+
          (pk.mode==='swap'?'<option value="rank"'+(pk.sort==='rank'?' selected':'')+'>เรียงตามอันดับแนะนำ</option><option value="date"'+(pk.sort==='date'?' selected':'')+'>เรียงตามวันสอนคืน</option>'
                            :'<option value="rank"'+(pk.sort!=='name'?' selected':'')+'>เรียงตามอันดับแนะนำ</option>')+
          '<option value="name"'+(pk.sort==='name'?' selected':'')+'>เรียงตามชื่อ</option></select>'+opts+'</div>';
      var bar='<div class="pick-bar"><div class="pick-bar-top"><div class="pick-title-grp">'+back+'<h1>'+(taken?'แก้ไขข้อเสนอ':'หาคนแทน')+'</h1>'+spec+'</div>'+count+'</div>'+tools+'</div>';
      var notice=taken?'<div class="banner info pick-notice"><div>ที่บันทึกไว้ตอนนี้: <b>'+h(A.partnerLabel(taken))+'</b> · '+(S.isSubOnly(taken)?'สอนแทน ไม่รับคืน'+(taken.y_note?' ('+h(taken.y_note)+')':''):'สอนคืน '+h(A.dMid(taken.date_back))+' คาบ '+h(taken.per_back))+' '+A.chip(taken.status)+
        ' — รายการเดิมยังอยู่จนกว่าจะกดบันทึก'+(taken.status==='เสนอ'?'':' และเมื่อแก้แล้วจะกลับเป็น “เสนอ” เพื่อขออนุมัติใหม่')+'</div></div>':'';
      return '<div class="pick-page">'+bar+notice+'<div class="pick-workspace"><div class="cand-pane" data-scroll-key="pickCands">'+table+'</div>'+
        '<aside class="inspector" id="det"><div class="insp-scroll" data-scroll-key="pickInsp">'+(detail?detail.body:'<p class="empty">เลือกครูจากรายการ เพื่อดูวันสอนคืน ข้อควรรู้ และตารางจำลองสองฝ่าย</p>')+'</div>'+
        (detail?'<div class="insp-foot">'+detail.foot+'</div>':'')+'</aside></div></div>';
    },
    // editing: bring the saved teacher and the saved week into view
    after:function(){
      if(pk.fresh && cur && cur.taken) ['.cand-tbl tr.on','.wk-btn.on'].forEach(function(q){ var el=document.querySelector(q); if(el) el.scrollIntoView({block:'nearest'}); });
    }
  };

  /* ---------- handlers ---------- */
  function selected(){
    if(!cur) return null;
    if(pk.mode==='swap') return cur.list.filter(function(c){ return ckey(c)===pk.sel; })[0]||null;
    return cur.subs.filter(function(s){ return ckey(s)===pk.sel; })[0]||null;
  }
  function makeEntry(ga){
    var s=selected(); if(!s) return null;
    var e=pk.mode==='swap' ? swapEntry(s, cur, ga) : subEntry(s, cur);
    if(cur.taken) e.id=cur.taken.id;   // a new version of the same entry
    return e;
  }
  function focusSel(){ var tr=document.querySelector('.cand-tbl tr.on'); if(tr){ tr.focus({preventScroll:true}); tr.scrollIntoView({block:'nearest'}); } }
  A.acts.candSel=function(el){ var k=el.getAttribute('data-key'); if(k===pk.sel) return; pk.sel=k; var y=document.querySelector('.insp-scroll'); if(y) y.scrollTop=0; A.rerender(); focusSel(); };
  A.acts.detClose=function(){ pk.sel=null; document.body.classList.remove('det-open'); A.rerender(); };
  A.acts.wkPick=function(el){ pk.chosen[el.getAttribute('data-key')]=+el.getAttribute('data-off'); A.rerender(); };
  A.acts.wkPast=function(){ pk.past=!pk.past; A.rerender(); };
  A.chgs.pkMode=function(el){ pk.mode=el.value; pk.sel=null; pk.sort='rank'; A.rerender(); };
  A.chgs.pkSort=function(el){ pk.sort=el.value; A.rerender(); };
  A.chgs.pkDept=function(el){ pk.dept=el.value; pk.sel=null; A.rerender(); };
  A.chgs.pkPref=function(el){ ui.pref=el.value; pk.chosen={}; A.rerender(); };
  A.chgs.pkProposed=function(el){ if(el.value){ ui.dateProposed=el.value; A.rerender(); } };
  A.inps.pkQ=function(el){ pk.q=el.value; A.rerender(); var q=document.getElementById('pkQ'); if(q){ q.focus(); try{ q.setSelectionRange(q.value.length,q.value.length); }catch(_){} } };
  A.acts.candSave=function(el){
    var e=makeEntry(el.getAttribute('data-ga')==='1'); if(!e) return;
    var edit=!!cur.taken, r=A.saveProposal(e, edit?cur.taken.id:null, true);
    if(!r.ok){ A.tell('บันทึกไม่ได้', '<p>'+h(r.error)+'</p><p class="muted">'+(edit?'รายการเดิมไม่ถูกแก้ไข — เลือกครูหรือสัปดาห์อื่น':'เลือกครูหรือสัปดาห์อื่น')+'</p>'); A.rerender(); return; }
    document.body.classList.remove('det-open');
    A.leavePick(edit, e);
  };
  A.acts.candSim=function(){
    var e=makeEntry(false); if(!e) return;
    A.draft={entry:e, back:location.hash, editId:cur.taken?cur.taken.id:null, same:!!cur.taken && A.sameDeal(e, cur.taken)};
    document.body.classList.remove('det-open');
    A.go('#packet/draft');
  };
  document.addEventListener('keydown', function(ev){
    if(A.route.name!=='pick' || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var t=ev.target, tr=t.closest && t.closest('tr[data-act="candSel"]');
    if((ev.key==='Enter' || ev.key===' ') && tr && t===tr){ ev.preventDefault(); A.acts.candSel(tr); return; }
    if(ev.key!=='ArrowDown' && ev.key!=='ArrowUp') return;
    // ↑/↓ walk the candidate list unless the user is typing or choosing in a control
    if(!tr && t.closest && t.closest('input,select,textarea,[contenteditable],dialog')) return;
    var rows=[].slice.call(document.querySelectorAll('.cand-tbl tr[data-act="candSel"]')); if(!rows.length) return;
    var i=rows.indexOf(document.querySelector('.cand-tbl tr.on')), j=ev.key==='ArrowDown'?Math.min(rows.length-1,i+1):Math.max(0,i-1);
    ev.preventDefault(); if(i<0) j=0; if(j!==i) A.acts.candSel(rows[j]);
  });
})();
