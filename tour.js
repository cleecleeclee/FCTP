/* 태풍FC 따라하기 투어 — 실제 화면을 한 곳씩 비추며 설명하는 가이드
 * 사용: <script src="tour.js"></script> 뒤에 FCTPTour.init({ key, name, minutes, accent, steps, ready, launcher })
 *  step = { ch:"챕터", sel:"선택자" | ["후보1","후보2"] | ()=>요소 | null, opt:true(대상 없으면 건너뜀), title, body(HTML), pre(){화면 이동}, wait:ms, skip(){true면 건너뜀} }
 *  ?tour=1 이면 바로 시작. 진행 위치는 localStorage에 기억(닫아도 이어보기).
 */
(function(){
'use strict';
var CSS='\
.ft-root{position:fixed;inset:0;z-index:99990;pointer-events:none;font-family:"Pretendard",system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif;color:#0f172a}\
.ft-dim{position:fixed;inset:0;background:transparent;transition:background .2s}\
.ft-root.center .ft-dim{background:rgba(15,23,42,.55);pointer-events:auto}\
.ft-spot{position:fixed;display:none;border-radius:12px;box-shadow:0 0 0 3px var(--ft-ac),0 0 0 9999px rgba(15,23,42,.55);transition:left .25s,top .25s,width .25s,height .25s}\
.ft-card{position:fixed;width:380px;max-width:calc(100vw - 24px);pointer-events:auto;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 18px 40px rgba(15,23,42,.22);overflow:hidden;font-size:14.5px;line-height:1.6}\
.ft-root.center .ft-card{left:50%!important;top:50%!important;transform:translate(-50%,-50%);width:440px}\
.ft-bar{height:4px;background:#f1f5f9}.ft-fill{height:4px;background:var(--ft-ac);transition:width .25s}\
.ft-head{display:flex;align-items:center;gap:8px;padding:12px 14px 0}\
.ft-ch{background:var(--ft-soft);color:var(--ft-ink);font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px}\
.ft-n{margin-left:auto;font-size:12px;color:#64748b;font-weight:600}\
.ft-mini{all:unset;cursor:pointer;font-size:12px;color:#64748b;padding:3px 8px;border-radius:6px;border:1px solid #e2e8f0}\
.ft-mini:hover{color:#0f172a;border-color:#cbd5e1}\
.ft-t{padding:8px 14px 0;font-size:16.5px;font-weight:800;letter-spacing:-.01em}\
.ft-b{padding:6px 14px 0;color:#475569}.ft-b b{color:#0f172a}\
.ft-b .k{display:inline-block;font-size:12.5px;font-weight:600;padding:2px 6px;border:1px solid #e2e8f0;border-bottom-width:2px;border-radius:6px;background:#fff;color:#0f172a;white-space:nowrap}\
.ft-act{display:flex;gap:8px;padding:14px 14px 8px}\
.ft-prev,.ft-next{all:unset;cursor:pointer;font-size:14px;font-weight:700;padding:10px 14px;border-radius:9px;text-align:center}\
.ft-prev{border:1px solid #e2e8f0;color:#475569}.ft-prev:hover{background:#f8fafc}\
.ft-next{flex:1;background:var(--ft-ac);color:#fff}.ft-next:hover{filter:brightness(.95)}\
.ft-next:focus-visible,.ft-prev:focus-visible{outline:2px solid #0f172a;outline-offset:2px}\
.ft-hint{padding:0 14px 12px;font-size:11.5px;color:#94a3b8}\
.ft-launch{position:fixed;right:16px;bottom:16px;z-index:99980;display:flex;align-items:stretch;gap:2px;max-width:calc(100vw - 32px);background:#0f172a;border-radius:14px;padding:5px;box-shadow:0 12px 30px rgba(15,23,42,.28);font-family:"Pretendard",system-ui,sans-serif}\
.ft-launch .go{all:unset;cursor:pointer;display:flex;flex-direction:column;gap:1px;padding:8px 12px;border-radius:10px;min-width:0}\
.ft-launch .go:hover{background:rgba(255,255,255,.08)}\
.ft-launch b{font-size:14px;color:#fff;font-weight:800}.ft-launch b i{font-style:normal;color:var(--ft-on)}\
.ft-launch span{font-size:12px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\
.ft-launch .x{all:unset;cursor:pointer;color:#94a3b8;padding:0 10px;border-radius:10px;font-size:18px;display:grid;place-items:center}\
.ft-launch .x:hover{color:#fff;background:rgba(255,255,255,.08)}\
.ft-toc{position:fixed;inset:0;z-index:99995;background:rgba(15,23,42,.5);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Pretendard",system-ui,sans-serif}\
.ft-toc-box{background:#fff;border-radius:14px;width:440px;max-width:100%;max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 40px rgba(15,23,42,.3)}\
.ft-toc-h{display:flex;align-items:center;padding:14px 16px;border-bottom:1px solid #e2e8f0;font-weight:800;font-size:14px}\
.ft-toc-h button{all:unset;cursor:pointer;margin-left:auto;font-size:12px;color:#64748b;padding:4px 9px;border:1px solid #e2e8f0;border-radius:6px}\
.ft-toc-l{overflow:auto;padding:6px}\
.ft-toc-ch{font-size:11px;font-weight:700;color:#94a3b8;padding:10px 10px 4px}\
.ft-toc-i{all:unset;box-sizing:border-box;cursor:pointer;display:flex;gap:10px;align-items:center;width:100%;padding:8px 10px;border-radius:8px;font-size:13.5px}\
.ft-toc-i:hover{background:#f8fafc}.ft-toc-i.on{background:var(--ft-soft);font-weight:700}\
.ft-toc-i em{font-style:normal;flex:none;width:22px;height:22px;border-radius:6px;background:#f1f5f9;display:grid;place-items:center;font-size:11px;font-weight:700;color:#475569}\
.ft-toc-i.on em{background:var(--ft-ac);color:#fff}\
@media (max-width:560px){html.ft-on body{padding-bottom:60vh!important}.ft-root:not(.center) .ft-card{left:12px!important;right:12px;width:auto!important;top:auto!important;bottom:12px}.ft-hint{display:none}}\
@media print{.ft-root,.ft-launch,.ft-toc{display:none!important}}\
@media (prefers-reduced-motion:reduce){.ft-spot,.ft-fill{transition:none}}';

var C=null, root, spot, card, fill, chEl, nEl, tEl, bEl, prevB, nextB, launchEl=null, tocEl=null, timer=null;
function st(){ try{ return JSON.parse(localStorage.getItem(C.key)||"{}")||{}; }catch(e){ return {}; } }
function put(p){ try{ var s=st(); for(var k in p) s[k]=p[k]; localStorage.setItem(C.key,JSON.stringify(s)); }catch(e){} }
function visible(el){ if(!el) return false; var r=el.getBoundingClientRect(); return r.width>2&&r.height>2&&getComputedStyle(el).visibility!=="hidden"; }
function find(sel){ if(!sel) return null; if(typeof sel==="function"){ var f=null; try{ f=sel(); }catch(e){} return visible(f)?f:null; } var list=[].concat(sel); for(var i=0;i<list.length;i++){ var el=null; try{ el=document.querySelector(list[i]); }catch(e){} if(visible(el)) return el; } return null; }
function skipped(i){ var s=C.steps[i]; if(!s) return false; if(s.opt&&!s.pre&&!find(s.sel)) return true; try{ return !!(s.skip&&s.skip()); }catch(e){ return false; } }

function build(){
  if(root) return;
  root=document.createElement("div"); root.className="ft-root";
  root.innerHTML='<div class="ft-dim"></div><div class="ft-spot"></div><div class="ft-card" role="dialog" aria-live="polite" aria-label="사용법 따라하기">'+
    '<div class="ft-bar"><div class="ft-fill"></div></div><div class="ft-head"><span class="ft-ch"></span><span class="ft-n"></span>'+
    '<button class="ft-mini" data-a="toc">목차</button><button class="ft-mini" data-a="x">닫기</button></div>'+
    '<div class="ft-t"></div><div class="ft-b"></div><div class="ft-act"><button class="ft-prev">← 이전</button><button class="ft-next">다음 →</button></div>'+
    '<div class="ft-hint">← → 방향키로 이동 · Esc 닫기(위치 기억) · T 목차</div></div>';
  document.body.appendChild(root); document.documentElement.classList.add("ft-on");
  spot=root.querySelector(".ft-spot"); card=root.querySelector(".ft-card"); fill=root.querySelector(".ft-fill");
  chEl=root.querySelector(".ft-ch"); nEl=root.querySelector(".ft-n"); tEl=root.querySelector(".ft-t"); bEl=root.querySelector(".ft-b");
  prevB=root.querySelector(".ft-prev"); nextB=root.querySelector(".ft-next");
  prevB.onclick=function(){ step(-1); };
  nextB.onclick=function(){ step(1); };
  root.querySelector('[data-a="x"]').onclick=stop;
  root.querySelector('[data-a="toc"]').onclick=function(){ toc(true); };
}
function step(dir){
  var i=(st().i||0)+dir;
  while(i>0 && i<C.steps.length-1 && skipped(i)) i+=dir;
  if(i>=C.steps.length) return finish();
  go(Math.max(0,i));
}
function go(i){
  if(i>=C.steps.length) return finish();
  put({i:i,on:true}); killLauncher(); build(); paint();
}
function paint(){
  var i=st().i||0, s=C.steps[i], n=C.steps.length; if(!root) return;
  chEl.textContent=s.ch; nEl.textContent=(i+1)+" / "+n; tEl.textContent=s.title; bEl.innerHTML=s.body;
  fill.style.width=((i+1)/n*100)+"%";
  prevB.style.visibility=i===0?"hidden":"visible";
  nextB.textContent=i===n-1?"마치기":(i===0?"시작하기 →":"다음 →");
  clearTimeout(timer);
  var ran=false; try{ if(s.pre){ s.pre(); ran=true; } }catch(e){}
  spot.style.display="none";
  if(!s.sel){ center(); return; }
  root.classList.remove("center"); card.style.transform="";
  card.style.visibility="hidden";
  timer=setTimeout(place, ran ? (s.wait||260) : 30);
}
function center(){
  root.classList.add("center"); spot.style.display="none"; card.style.visibility="";
  card.style.left=card.style.top=card.style.bottom=card.style.right="";
  try{ nextB.focus({preventScroll:true}); }catch(e){}
}
function place(){
  var s=C.steps[st().i||0]; if(!root||!s) return;
  var el=find(s.sel);
  if(!el){ center(); return; }
  var r=el.getBoundingClientRect(), vh=innerHeight;
  if(r.top<70||r.bottom>vh-20){
    el.scrollIntoView({block:r.height>vh*.6?"start":"center"});
    timer=setTimeout(function(){ at(el); },200); return;
  }
  at(el);
}
function at(el){
  var pad=6, r=el.getBoundingClientRect(), vh=innerHeight, vw=innerWidth;
  var top=r.top-pad, left=Math.max(4,r.left-pad), w=Math.min(r.width+pad*2,vw-8), h=r.height+pad*2;
  var mobile=vw<=560;
  var maxH=mobile?vh*.5:vh*.8;
  if(h>maxH){ h=maxH; }
  top=Math.max(4,top);
  spot.style.display="block"; spot.style.left=left+"px"; spot.style.top=top+"px"; spot.style.width=w+"px"; spot.style.height=h+"px";
  card.style.visibility="";
  if(mobile){
    /* 모바일: 카드는 아래 고정. 대상이 카드에 가리면 위로 스크롤 */
    var ch=card.offsetHeight+24;
    if(top+h>vh-ch && top>80){ scrollBy(0,Math.min(top-70, top+h-(vh-ch))); timer=setTimeout(function(){ at2(el); },180); }
    try{ nextB.focus({preventScroll:true}); }catch(e){}
    return;
  }
  var cw=Math.min(380,vw-24), chh=card.offsetHeight||240, cx, cy;
  if(vw-(left+w)>cw+24){ cx=left+w+14; cy=Math.min(Math.max(12,top),vh-chh-12); }
  else if(vh-(top+h)>chh+20){ cx=Math.max(12,Math.min(left,vw-cw-12)); cy=top+h+12; }
  else if(top>chh+20){ cx=Math.max(12,Math.min(left,vw-cw-12)); cy=top-chh-12; }
  else if(left>cw+24){ cx=left-cw-14; cy=Math.min(Math.max(12,top),vh-chh-12); }
  else { cx=vw-cw-12; cy=vh-chh-12; }
  card.style.left=cx+"px"; card.style.top=cy+"px";
  try{ nextB.focus({preventScroll:true}); }catch(e){}
}
function at2(el){ var r=el.getBoundingClientRect(), pad=6; spot.style.top=Math.max(4,r.top-pad)+"px"; spot.style.left=Math.max(4,r.left-pad)+"px"; }
function stop(){ put({on:false}); clearTimeout(timer); document.documentElement.classList.remove("ft-on"); if(root){ root.remove(); root=null; } try{ C.onEnd&&C.onEnd(); }catch(e){} launcher(); }
function finish(){ put({on:false,done:true,i:0}); clearTimeout(timer); document.documentElement.classList.remove("ft-on"); if(root){ root.remove(); root=null; } try{ C.onEnd&&C.onEnd(); }catch(e){} launcher(); }
function start(){ toc(false); put({i:0,on:true,done:false,hide:false}); go(0); }
function resume(){ var s=st(); if(s.done||!(s.i>0)) start(); else go(s.i); }

function launcher(){
  killLauncher();
  if(C.launcher===false) return;
  var s=st(); if(s.hide||s.done) return;
  var i=s.i||0, main, sub;
  if(i>0){ main='<b><i>▶</i> 이어보기 '+(i+1)+'/'+C.steps.length+'</b>'; sub=C.steps[i].title; }
  else { main='<b><i>▶</i> 사용법 따라하기 · '+C.minutes+'분</b>'; sub=C.name+' 화면을 하나씩 짚어 드려요'; }
  launchEl=document.createElement("div"); launchEl.className="ft-launch";
  launchEl.innerHTML='<button class="go">'+main+'<span>'+sub+'</span></button><button class="x" aria-label="안내 숨기기" title="숨기기 (메뉴에서 다시 볼 수 있어요)">×</button>';
  launchEl.querySelector(".go").onclick=resume;
  launchEl.querySelector(".x").onclick=function(){ put({hide:true}); killLauncher(); };
  document.body.appendChild(launchEl);
}
function killLauncher(){ if(launchEl){ launchEl.remove(); launchEl=null; } }

function toc(open){
  if(tocEl){ tocEl.remove(); tocEl=null; }
  if(!open) return;
  var cur=st().i||0, h="", last="";
  C.steps.forEach(function(s,i){
    if(s.ch!==last){ h+='<div class="ft-toc-ch">'+s.ch+'</div>'; last=s.ch; }
    h+='<button class="ft-toc-i'+(i===cur&&root?' on':'')+'" data-i="'+i+'"><em>'+(i+1)+'</em><span>'+s.title+'</span></button>';
  });
  tocEl=document.createElement("div"); tocEl.className="ft-toc"; tocEl.style.cssText=vars();
  tocEl.innerHTML='<div class="ft-toc-box" role="dialog" aria-label="따라하기 목차"><div class="ft-toc-h">'+C.name+' 따라하기 · '+C.steps.length+'단계<button data-a="x">닫기</button></div><div class="ft-toc-l">'+h+'</div></div>';
  tocEl.onclick=function(e){
    if(e.target===tocEl||(e.target.getAttribute&&e.target.getAttribute("data-a")==="x")){ toc(false); return; }
    var b=e.target.closest(".ft-toc-i"); if(b){ toc(false); go(+b.getAttribute("data-i")); }
  };
  document.body.appendChild(tocEl);
}
function vars(){ return "--ft-ac:"+C.accent+";--ft-soft:"+C.soft+";--ft-ink:"+C.ink+";--ft-on:"+C.on; }

document.addEventListener("keydown",function(e){
  if(!C) return;
  var t=(document.activeElement&&document.activeElement.tagName)||"";
  if(/INPUT|TEXTAREA|SELECT/.test(t)) return;
  if(e.key==="Escape"){ if(tocEl) toc(false); else if(root) stop(); return; }
  if(!root) return;
  if(e.key==="t"||e.key==="T"||e.key==="ㅅ"){ toc(!tocEl); return; }
  if(e.key==="ArrowRight"){ e.preventDefault(); step(1); }
  if(e.key==="ArrowLeft"){ e.preventDefault(); step(-1); }
});
var rz; addEventListener("resize",function(){ clearTimeout(rz); rz=setTimeout(function(){ if(root) paint(); },150); });

window.FCTPTour={
  init:function(cfg){
    C=cfg; C.accent=C.accent||"#1f55e6"; C.soft=C.soft||"#eef4ff"; C.ink=C.ink||"#1840b8"; C.on=C.on||"#93b4ff";
    var style=document.createElement("style"); style.textContent=CSS; document.head.appendChild(style);
    document.documentElement.style.setProperty("--ft-ac",C.accent); document.documentElement.style.setProperty("--ft-soft",C.soft);
    document.documentElement.style.setProperty("--ft-ink",C.ink); document.documentElement.style.setProperty("--ft-on",C.on);
    var auto=/[?&]tour=1/.test(location.search);
    (function wait(n){
      var ok=true; try{ ok=!C.ready||C.ready(); }catch(e){ ok=false; }
      if(!ok){ setTimeout(function(){ wait(n+1); },n<100?150:600); return; }
      var s=st();
      if(auto) start();
      else if(s.on&&typeof s.i==="number"&&s.i<C.steps.length) go(s.i);
      else launcher();
    })(0);
  },
  start:start, stop:stop, toc:function(){ toc(true); }, launcher:launcher
};
})();
