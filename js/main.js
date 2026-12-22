/* Preview UI — shell + boot. Loaded last. */
(function(){
  'use strict';
  var A=window.APP, S=A.S, STORE=A.STORE, h=A.h, ui=A.ui;
  A.pristine='<!DOCTYPE html>\n'+document.documentElement.outerHTML;   // untouched markup, for the ready-file export
  var TITLE=document.title;

  A.renderShell=function(){
    var sem=A.sem(), box=document.getElementById('topCtx'), ds=S.daysSince(STORE.data.lastBackupAt), n=A.route.name;
    if(n!=='pick') document.body.classList.remove('det-open');
    // the form prints full-bleed page images; everything else keeps the normal margins
    // and the weekly timetables (ตารางไปคุย, ตารางสอน) print landscape without the user setting it
    var PAGE={form:'@media print{@page{size:A4 portrait;margin:0}}', packet:'@media print{@page{size:A4 landscape;margin:9mm 10mm}}', timetable:'@media print{@page{size:A4 landscape;margin:9mm 10mm}}', mine:'@media print{@page{size:A4 landscape;margin:0}}'};
    var ps=document.getElementById('pageStyle');
    if(PAGE[n]){ if(!ps){ ps=document.createElement('style'); ps.id='pageStyle'; document.head.appendChild(ps); } ps.textContent=PAGE[n]; }
    else if(ps) ps.remove();
    if(n!=='form' && n!=='timetable') document.title=TITLE;
    var arch=!!(sem && sem.meta && sem.meta.archived);
    document.body.classList.toggle('is-archived', arch);
    // global context bar: the absent teacher can be changed from every page
    var who='', hasT=!!(sem && sem.schedule && sem.schedule.length);
    if(hasT){ A.ensureContext(); var t=ui.meId?A.teacher(ui.meId):null;
      who='<button class="ctx-who" data-act="pickMe" title="เปลี่ยนครูผู้ลา"><span>ผู้ลา</span><strong>'+(t?h(t.name):'เลือกครู…')+'</strong>'+A.icon('chevDown')+'</button>'; }
    var stale=!!sem && (ds==null || ds>30);
    var bar=who+
      (sem?'<span class="ctx-sem">ภาคเรียน '+S.esc(sem.meta.label)+(arch?' · <b>อ่านอย่างเดียว</b>':'')+'</span>':'<span class="ctx-sem">ยังไม่มีข้อมูล</span>')+
      (stale?'<a class="ctx-backup" href="#data/out" title="สำรองล่าสุด: '+(ds==null?'ยังไม่เคยสำรอง':ds+' วันที่แล้ว')+' — กดเพื่อสำรองข้อมูล"><i aria-hidden="true"></i><span>'+(ds==null?'ยังไม่สำรอง':'สำรอง '+ds+' วันก่อน')+'</span></a>':'')+
      '<span class="ctx-size" role="group" aria-label="ขนาดตัวอักษร"><button data-act="uiSmaller" title="ตัวอักษรเล็กลง" aria-label="ตัวอักษรเล็กลง"'+(A.scaleIdx()===0?' disabled':'')+'>ก−</button>'+
        '<span class="mono">'+Math.round(A.scale()*100)+'%</span><button data-act="uiBigger" title="ตัวอักษรใหญ่ขึ้น" aria-label="ตัวอักษรใหญ่ขึ้น"'+(A.scaleIdx()===SCALES.length-1?' disabled':'')+'>ก+</button></span>'+
      '<a class="ctx-legacy" href="legacy/">เว็บเดิม ↗</a>';
    box.innerHTML=bar;   // every data value above is escaped (h = S.esc)
    // pending count on "รายการ": proposals and waiting approvals that involve the absent teacher (or everyone)
    var nc=document.getElementById('navCount'), pend=0;
    if(sem) A.live().forEach(function(e){ if(e.status!=='อนุมัติแล้ว' && !S.isFinished(e) && (!ui.meId || e.me_id===ui.meId || e.y_id===ui.meId)) pend++; });
    nc.hidden=!pend; nc.textContent=pend||'';
    var ro=document.getElementById('roBar');
    ro.hidden=!arch;
    if(!ro.hidden) ro.innerHTML='กำลังดูภาคเรียน '+S.esc(sem.meta.label)+' ที่เก็บไว้ (อ่านอย่างเดียว) — <a href="#data/sem">สลับกลับภาคเรียนปัจจุบัน</a>เพื่อบันทึกหรือแก้ไข';
  };

  /* text scale: the whole screen UI is sized in rem from one root (css: --ui-scale). Layout tiers
     follow the EFFECTIVE width (window ÷ scale), so bigger text never squeezes the columns.
     A per-device convenience kept in its own localStorage key, outside the data store. */
  var SCALES=[1, 1.1, 1.2, 1.3, 1.4], SKEY='swap_ui_scale', scale=1.2;
  try{ var sv=parseFloat(localStorage.getItem(SKEY)); if(SCALES.indexOf(sv)>=0) scale=sv; }catch(_){ scale=1.2; }
  A.scale=function(){ return scale; };
  A.scaleIdx=function(){ return SCALES.indexOf(scale); };
  A.applyScale=function(){
    var root=document.documentElement, w=window.innerWidth/scale;
    root.style.setProperty('--ui-scale', String(scale));
    root.classList.toggle('w-lt1280', w<1280); root.classList.toggle('w-lt1024', w<1024);
  };
  function setScale(i){
    i=Math.max(0, Math.min(SCALES.length-1, i)); if(SCALES[i]===scale) return;
    scale=SCALES[i]; try{ localStorage.setItem(SKEY, String(scale)); }catch(_){ scale=SCALES[i]; }
    A.applyScale(); A.rerender();
  }
  A.acts.uiSmaller=function(){ setScale(A.scaleIdx()-1); };
  A.acts.uiBigger=function(){ setScale(A.scaleIdx()+1); };
  window.addEventListener('resize', A.applyScale);
  A.applyScale();

  STORE.load();
  if(!STORE.loadError){ A.deriveMissing(); A.bootEmbedded(); }
  STORE.prevActiveRowCount=(function(){ var a=STORE.activeSemester(); return a&&a.schedule?a.schedule.length:null; })();
  try{ localStorage.setItem('swap_preview_last_open', new Date().toISOString()); }catch(_){}
  if(STORE.loadError && (!location.hash || location.hash==='#plan')) location.hash='#data';
  A.render();
})();
