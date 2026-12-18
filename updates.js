/* 태풍FC 업데이트 내역 — 보호자 앱(index.html)·관리콘솔(admin.html) 공용
 * - 데이터: updates.json (서비스워커가 저장하지 않아 항상 최신)
 * - 새 소식 숫자: 아직 안 본 항목 수. 항목이 추가되거나 상태가 바뀌면 다시 셉니다.
 * - 사용: <script src="updates.js" data-scope="parent|admin"></script>
 *         메뉴에 [data-upd-open] 버튼, 숫자 자리 [data-upd-n]
 */
(function(){
  const me=document.currentScript;
  const SCOPE=(me&&me.dataset.scope)||"parent";
  const KEY="fctp-upd-seen-"+SCOPE, CACHE="fctp-upd-data";
  const ST={done:["반영 완료","ok"],doing:["진행 중","go"],plan:["반영 예정","plan"],review:["검토 중","rv"]};
  let data=null, items=[], fresh=new Set();
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const seen=()=>{ try{ return new Set(JSON.parse(localStorage.getItem(KEY)||"[]")); }catch(e){ return new Set(); } };
  const keyOf=it=>it.id+":"+it.status;
  const visible=it=>SCOPE==="admin"||it.app!=="admin";

  // 데이터 구조: meetings(출처 #미팅 N) · updates(반영 #업데이트 N) · items(meeting, update)
  let groups=[], mtag={};
  function collect(){
    items=[]; groups=[]; mtag={};
    if(!data) return;
    if(data.updates){
      (data.meetings||[]).forEach(m=>mtag[m.id]=m.tag);
      groups=data.updates.map(u=>({id:u.id,title:u.tag,date:u.target?("목표 "+u.target):"",summary:SCOPE==="parent"&&u.psummary?u.psummary:u.summary}));
      (data.items||[]).forEach(it=>{ if(visible(it)) items.push(Object.assign({round:it.update},it)); });
    }else{ // 이전 형식(rounds)
      groups=(data.rounds||[]).map(r=>({id:r.id,title:r.title,date:r.date,summary:r.summary}));
      groups.forEach(g=>(data.rounds.find(r=>r.id===g.id).items||[]).forEach(it=>{ if(visible(it)) items.push(Object.assign({round:g.id},it)); }));
    }
  }
  function count(){ const s=seen(); return items.filter(it=>!s.has(keyOf(it))).length; }
  function paint(){
    const n=count();
    document.querySelectorAll("[data-upd-n]").forEach(b=>{ b.hidden=!n; b.textContent=n>99?"99+":n; });
    document.querySelectorAll("[data-upd-dot]").forEach(b=>{ b.hidden=!n; });
    document.querySelectorAll("[data-upd-open]").forEach(b=>b.setAttribute("aria-label","업데이트 내역"+(n?` · 새 소식 ${n}건`:"")));
  }
  async function load(){
    try{ const c=localStorage.getItem(CACHE); if(c){ data=JSON.parse(c); collect(); paint(); } }catch(e){}
    try{
      const r=await fetch("updates.json",{cache:"no-cache"});
      if(r.ok){ data=await r.json(); try{ localStorage.setItem(CACHE,JSON.stringify(data)); }catch(e){} collect(); paint(); }
    }catch(e){}
  }

  function css(){
    if(document.getElementById("updCss")) return;
    const s=document.createElement("style"); s.id="updCss";
    s.textContent=`
.upd-n{min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#e11d48;color:#fff;font:700 11px/18px Pretendard,system-ui,sans-serif;font-style:normal;text-align:center;margin-left:auto;box-sizing:border-box}
.upd-n[hidden],.upd-dot[hidden]{display:none!important}
.upd-dot{position:absolute;top:4px;right:4px;width:9px;height:9px;border-radius:50%;background:#e11d48;box-shadow:0 0 0 2px #fff}
.upd-ov{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.38);display:flex;justify-content:flex-end;animation:updF .16s ease-out}
.upd-pn{width:min(460px,100vw);height:100%;background:#fff;color:#0f172a;display:flex;flex-direction:column;box-shadow:-12px 0 40px rgba(15,23,42,.18);font-family:Pretendard,system-ui,sans-serif;animation:updS .22s cubic-bezier(.2,.8,.2,1)}
@keyframes updF{from{opacity:0}}@keyframes updS{from{transform:translateX(24px);opacity:.4}}
.upd-hd{display:flex;align-items:flex-start;gap:12px;padding:20px 20px 14px;border-bottom:1px solid #e2e8f0}
.upd-hd h2{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em}
.upd-hd p{margin:4px 0 0;font-size:13px;color:#64748b;line-height:1.5}
.upd-x{all:unset;cursor:pointer;margin-left:auto;width:34px;height:34px;border-radius:8px;display:grid;place-items:center;color:#475569;flex:none}
.upd-x:hover{background:#f1f5f9}.upd-x:focus-visible,.upd-tab:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
.upd-tabs{display:flex;gap:6px;padding:12px 20px 0;flex-wrap:wrap}
.upd-tab{all:unset;cursor:pointer;font-size:12.5px;font-weight:600;padding:6px 11px;border-radius:999px;border:1px solid #e2e8f0;color:#334155;background:#fff}
.upd-tab[aria-pressed=true]{background:#0f172a;border-color:#0f172a;color:#fff}
.upd-bd{flex:1;overflow-y:auto;padding:14px 20px 28px;-webkit-overflow-scrolling:touch}
.upd-rd{margin:6px 0 16px}
.upd-rh{display:flex;align-items:baseline;gap:8px;margin:0 0 4px}
.upd-rh b{font-size:16px;font-weight:800}.upd-rh span{font-size:12px;color:#64748b}
.upd-rs{font-size:13px;color:#475569;margin:0 0 10px;line-height:1.5}
.upd-sum{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
.upd-sum span{font-size:12px;color:#334155;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:3px 8px}
.upd-it{position:relative;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin:0 0 8px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.upd-it.new{border-color:#fecdd3;background:#fffbfc}
.upd-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:5px}
.upd-it h3{margin:0;font-size:14.5px;font-weight:700;line-height:1.4}
.upd-it p{margin:4px 0 0;font-size:13px;color:#475569;line-height:1.55}
.upd-c{font-size:11px;font-weight:700;border-radius:5px;padding:2px 7px;line-height:16px}
.upd-c.ok{background:#dcfce7;color:#15803d}.upd-c.go{background:#dbeafe;color:#1d4ed8}.upd-c.plan{background:#fef3c7;color:#b45309}.upd-c.rv{background:#ede9fe;color:#6d28d9}
.upd-c.ar{background:#f1f5f9;color:#475569}.upd-c.mt{background:#0f172a;color:#fff}.upd-c.ap{background:#fff;border:1px solid #e2e8f0;color:#64748b}
.upd-c.p0{background:#ffe4e6;color:#be123c}.upd-c.p1{background:#ffedd5;color:#c2410c}.upd-c.p2{background:#f1f5f9;color:#475569}
.upd-new{font-size:10.5px;font-weight:800;color:#e11d48;letter-spacing:.04em;margin-left:auto}
.upd-ft{padding:12px 20px calc(14px + env(safe-area-inset-bottom));border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;line-height:1.5}
.upd-empty{padding:40px 0;text-align:center;color:#64748b;font-size:14px}
.upd-cat{margin:14px 0 8px;display:flex;align-items:center;gap:8px}
.upd-cat b{font-size:13px;font-weight:800;color:#0f172a;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:6px;padding:3px 9px}
.upd-cat span{font-size:12px;color:#94a3b8}
.upd-cat:after{content:"";flex:1;height:1px;background:#e2e8f0}
.upd-ba{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;margin:8px 0 0;font-size:13px;line-height:1.5}
.upd-ba dt{font-size:11px;font-weight:700;letter-spacing:.02em;padding-top:2px}
.upd-ba dd{margin:0}
.upd-ba .b{color:#94a3b8}.upd-ba dd.b{color:#94a3b8}
.upd-ba .a{color:#2563eb}.upd-ba dd.a{color:#0f172a;font-weight:600}
.upd-tab small{font-weight:500;opacity:.7;margin-left:3px}`;
    document.head.appendChild(s);
  }

  let filter="admin", lastFocus=null;
  const CATS=["공지","픽업","알림","스케줄","회원","메뉴"];
  const catOf=it=>it.cat||({일정:"스케줄"}[it.area])||it.area||"기타";
  const inTab=(it,f)=>SCOPE!=="admin"||it.app===f||it.app==="both";
  function body(){
    const s=seen();
    const rounds=data&&data.updates?groups:groups.slice().reverse();
    const html=rounds.map(r=>{
      const its=items.filter(it=>it.round===r.id&&inTab(it,filter));
      if(!its.length) return "";
      const by=k=>its.filter(it=>it.status===k).length;
      const cats=[...new Set(its.map(catOf))].sort((a,b)=>{ const x=CATS.indexOf(a),y=CATS.indexOf(b); return (x<0?99:x)-(y<0?99:y); });
      return `<section class="upd-rd"><div class="upd-rh"><b>${esc(r.title)}</b><span>${esc(r.date||"")}</span></div>
        ${r.summary?`<p class="upd-rs">${esc(r.summary)}</p>`:""}
        <div class="upd-sum">${Object.keys(ST).filter(k=>by(k)).map(k=>`<span>${ST[k][0]} ${by(k)}</span>`).join("")}</div>
        ${cats.map(c=>{ const ci=its.filter(it=>catOf(it)===c);
          return `<div class="upd-cat"><b>[${esc(c)}]</b><span>${ci.length}건</span></div>`+ci.map(it=>{
          const st=ST[it.status]||["",""], isNew=fresh.has(keyOf(it)), P=SCOPE==="parent";
          const bf=P&&it.pbefore?it.pbefore:it.before, af=P&&it.pafter?it.pafter:it.after, d=P&&it.pdesc?it.pdesc:it.desc;
          const meta=SCOPE==="admin"?`${mtag[it.meeting]?`<span class="upd-c mt">${esc(mtag[it.meeting])}</span>`:""}${/^P\d/.test(it.prio||"")?`<span class="upd-c ${it.prio.toLowerCase()}">${esc(it.prio)}</span>`:""}`:"";
          return `<article class="upd-it${isNew?" new":""}"><div class="upd-top"><span class="upd-c ${st[1]}">${st[0]}</span>${meta}${isNew?`<span class="upd-new">NEW</span>`:""}</div><h3>${esc(it.title)}</h3>
            ${bf||af?`<dl class="upd-ba">${bf?`<dt class="b">Before</dt><dd class="b">${esc(bf)}</dd>`:""}${af?`<dt class="a">After</dt><dd class="a">${esc(af)}</dd>`:""}</dl>`:d?`<p>${esc(d)}</p>`:""}</article>`; }).join(""); }).join("")}
      </section>`;
    }).join("");
    return html||`<div class="upd-empty">${data?"표시할 업데이트가 없습니다.":"업데이트 내역을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요."}</div>`;
  }
  function open(){
    css(); close(true); lastFocus=document.activeElement;
    const s=seen(); fresh=new Set(items.filter(it=>!s.has(keyOf(it))).map(keyOf));
    const ov=document.createElement("div"); ov.className="upd-ov"; ov.id="updOv";
    const tabs=SCOPE==="admin"?`<div class="upd-tabs" role="group" aria-label="보기">${[["admin","관리콘솔"],["parent","회원앱"]].map(([k,n])=>`<button class="upd-tab" data-f="${k}" aria-pressed="${filter===k}">${n}<small>${items.filter(it=>inTab(it,k)).length}</small></button>`).join("")}</div>`:"";
    ov.innerHTML=`<div class="upd-pn" role="dialog" aria-modal="true" aria-labelledby="updT">
      <div class="upd-hd"><div><h2 id="updT">업데이트 내역</h2><p>${SCOPE==="admin"?"기능·메뉴별로 무엇이 바뀌었는지 보여 줍니다. 회원앱 탭은 보호자에게 보이는 내용과 같습니다.":"보내 주신 의견으로 무엇이 바뀌었는지 메뉴별로 알려 드려요."}</p></div><button class="upd-x" aria-label="닫기"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
      ${tabs}<div class="upd-bd" id="updB">${body()}</div>
      <div class="upd-ft">${SCOPE==="admin"?"내용 수정: 저장소의 updates.json (항목 추가·상태 변경 시 새 소식 숫자가 다시 표시됩니다)":"의견은 감독님 개인톡이나 [감독님께 알리기]로 보내 주세요."}</div></div>`;
    ov.addEventListener("click",e=>{
      if(e.target===ov||e.target.closest(".upd-x")) return close();
      const t=e.target.closest(".upd-tab"); if(t){ filter=t.dataset.f; ov.querySelectorAll(".upd-tab").forEach(b=>b.setAttribute("aria-pressed",b===t)); ov.querySelector("#updB").innerHTML=body(); }
    });
    ov.addEventListener("keydown",e=>{ if(e.key==="Escape") close(); });
    document.body.appendChild(ov);
    setTimeout(()=>{ const x=ov.querySelector(".upd-x"); x&&x.focus(); },20);
    // 열면 모두 본 것으로 기록 (목록의 NEW 표시는 이번 열람 동안 유지)
    try{ localStorage.setItem(KEY,JSON.stringify(items.map(keyOf))); }catch(e){}
    paint();
    if(!data) load().then(()=>{ const b=document.getElementById("updB"); if(b) b.innerHTML=body(); });
  }
  function close(quiet){ const o=document.getElementById("updOv"); if(o){ o.remove(); if(!quiet&&lastFocus&&lastFocus.focus) try{ lastFocus.focus(); }catch(e){} } }

  document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-upd-open]"); if(b){ e.preventDefault(); open(); } });
  window.FCTPUpd={open,close,paint,count:()=>count(),reload:load};
  css(); load();
})();
