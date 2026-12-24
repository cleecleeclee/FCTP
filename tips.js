/* 새 기능 팁 카드 (보호자 앱·관리자 콘솔 공통)
 * - 새 기능이 화면에 처음 보일 때 그 자리를 가리키는 1장짜리 카드를 한 번만 띄움
 * - 한 번 열 때 최대 1장, 둘러보기·다른 창이 떠 있으면 띄우지 않음, 본 팁은 이 기기에 기록
 * - 기능을 추가할 때는 아래 TIPS에 항목 하나만 더하면 됨 (id는 새로 지을 것)
 * 사용: <script src="tips.js" data-scope="parent|admin"></script>
 */
(function(){
  const me=document.currentScript, SCOPE=(me&&me.dataset.scope)||"parent", KEY="fctp-tips";
  const art={
    file:`<div class="tp-mini"><i style="top:14px;width:60%"></i><i style="top:30px"></i><i style="top:46px;width:70%"></i></div>`,
    status:`<div class="tp-row"><span class="tp-pill">확인 전</span><span class="tp-pill ok">반영됨</span></div>`,
    bell:`<div class="tp-big">🔔<small> 전체 → 필요한 보호자만</small></div>`
  };
  const TIPS=[
    { id:"p-file-prev", scope:"parent", sel:".bd-file", art:art.file, bg:"linear-gradient(135deg,#eff6ff,#fdf2f8)",
      kicker:"새 기능", title:"첨부파일을 앱 안에서 바로 봐요", body:"📎 파일을 누르면 내려받지 않고 바로 미리 볼 수 있어요." },
    { id:"p-req-status", scope:"parent", sel:"button.pt-main", art:art.status, bg:"linear-gradient(135deg,#f0fdf4,#eff6ff)",
      when:()=>{ try{ return JSON.parse(localStorage.getItem("fctp-rpt-sent")||"[]").length>0; }catch(e){ return false; } },
      kicker:"알아 두세요", title:"처리 상태는 여기서 봐요", body:"가운데 <b>알리기</b>를 누르면 아래 <b>최근 보낸 요청</b>에서 ‘확인 전·반영됨’을 볼 수 있어요." },
    { id:"a-rchg-to", scope:"admin", sel:"#rchgF select[name=to]", art:art.bell, bg:"linear-gradient(135deg,#fdf2f8,#fff7ed)",
      kicker:"바뀐 점", title:"알림이 필요한 보호자에게만", body:"바뀐 요일에 타는 아이 보호자에게만 가요. 전체에게 보내려면 여기서 바꾸세요." }
  ].filter(t=>t.scope===SCOPE);

  const seen=()=>{ try{ return JSON.parse(localStorage.getItem(KEY)||"[]"); }catch(e){ return []; } };
  const mark=id=>{ try{ const s=seen(); if(!s.includes(id)){ s.push(id); localStorage.setItem(KEY,JSON.stringify(s.slice(-100))); } }catch(e){} };
  let shown=false, cur=null, timer=0;

  function css(){ if(document.getElementById("tpCss")) return; const s=document.createElement("style"); s.id="tpCss"; s.textContent=`
.tp-catch{position:fixed;inset:0;z-index:100000;background:transparent}
.tp-spot{position:fixed;z-index:100001;border-radius:12px;box-shadow:0 0 0 3px #93c5fd,0 0 0 9999px rgba(15,23,42,.32);pointer-events:none;transition:all .15s}
.tp-card{position:fixed;z-index:100002;width:min(300px,calc(100vw - 24px));background:#fff;color:#0f172a;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 12px 32px rgba(15,23,42,.22);font:15px/1.55 Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;animation:tpIn .18s ease-out}
@keyframes tpIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.tp-card .tp-ar{position:absolute;width:14px;height:14px;background:#fff;transform:rotate(45deg);border:1px solid #e2e8f0}
.tp-card.below .tp-ar{top:-8px;border-right:0;border-bottom:0}.tp-card.above .tp-ar{bottom:-8px;border-left:0;border-top:0}
.tp-art{height:104px;display:grid;place-items:center;border-radius:15px 15px 0 0;overflow:hidden}
.tp-bd{padding:12px 16px 14px}.tp-k{display:inline-block;font-size:11px;font-weight:800;color:#1d4ed8;background:#dbeafe;border-radius:999px;padding:1px 8px}
.tp-card h3{margin:6px 0 2px;font-size:16px;line-height:1.4}.tp-card p{margin:0;font-size:13.5px;color:#334155}
.tp-acts{display:flex;justify-content:flex-end;margin-top:12px}
.tp-ok{min-height:44px;padding:0 18px;border:0;border-radius:10px;background:#0f172a;color:#fff;font:inherit;font-weight:700;cursor:pointer}
.tp-x{position:absolute;top:8px;right:8px;width:36px;height:36px;border:0;border-radius:999px;background:rgba(255,255,255,.85);color:#0f172a;font-size:15px;cursor:pointer}
.tp-mini{width:150px;height:70px;border-radius:10px;background:#fff;border:1px solid #e2e8f0;box-shadow:0 4px 10px rgba(15,23,42,.08);position:relative}
.tp-mini i{position:absolute;left:12px;right:12px;height:6px;border-radius:3px;background:#cbd5e1}
.tp-row{display:flex;gap:6px}.tp-pill{background:#f1f5f9;border-radius:999px;padding:3px 10px;font-size:12px}.tp-pill.ok{background:#dcfce7;color:#166534;font-weight:700}
.tp-big{font-size:32px}.tp-big small{font-size:14px;color:#475569;font-weight:600}`; document.head.appendChild(s); }

  const vis=el=>{ if(!el||!el.isConnected) return false; const r=el.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=="hidden"; };
  /* 다른 창이 떠 있으면(타깃이 그 창 안이 아니면) 기다림 */
  function blocked(el){
    if(document.documentElement.classList.contains("ft-on")) return true;              // 둘러보기 중
    if(document.getElementById("updOv")) return true;                                   // 업데이트 내역
    const m=document.getElementById("modal"); if(m&&m.classList.contains("open")&&!m.contains(el)) return true;   // 보호자 앱 창
    const l=document.getElementById("layer"); if(l&&l.innerHTML.trim()&&getComputedStyle(l).display!=="none"&&!l.contains(el)) return true;  // 관리자 창
    return false;
  }
  function place(){
    if(!cur) return; const r=cur.el.getBoundingClientRect(), c=cur.card, sp=cur.spot, pad=6;
    if(!vis(cur.el)) return close();
    const st=Math.max(2,r.top-pad), sl=Math.max(2,r.left-pad);   // 화면 밖으로 잘리지 않게
    Object.assign(sp.style,{left:sl+"px",top:st+"px",width:Math.min(innerWidth-2,r.right+pad)-sl+"px",height:Math.min(innerHeight-2,r.bottom+pad)-st+"px"});
    const cw=c.offsetWidth, ch=c.offsetHeight, vw=innerWidth, vh=innerHeight;
    const below=r.bottom+14+ch<vh-8||r.top-14-ch<8;
    const left=Math.max(12,Math.min(vw-cw-12,r.left+r.width/2-cw/2));
    c.className="tp-card "+(below?"below":"above"); c.style.left=left+"px"; c.style.top=(below?r.bottom+14:r.top-14-ch)+"px";
    c.querySelector(".tp-ar").style.left=Math.max(16,Math.min(cw-30,r.left+r.width/2-left-7))+"px";
  }
  function close(){
    if(!cur) return; mark(cur.t.id); [cur.catch,cur.spot,cur.card].forEach(x=>x.remove());
    removeEventListener("resize",place); removeEventListener("scroll",place,true); document.removeEventListener("keydown",esc,true);
    const back=cur.el; cur=null; try{ back.focus({preventScroll:true}); }catch(e){}
  }
  function esc(e){ if(e.key==="Escape"&&cur){ e.stopPropagation(); close(); } }
  function show(t,el){
    css(); shown=true;
    if(el.getBoundingClientRect().bottom>innerHeight-70||el.getBoundingClientRect().top<60) el.scrollIntoView({block:"center",behavior:"instant"});
    const k=document.createElement("div"); k.className="tp-catch"; k.addEventListener("click",close);
    const sp=document.createElement("div"); sp.className="tp-spot";
    const c=document.createElement("div"); c.className="tp-card below"; c.setAttribute("role","dialog"); c.setAttribute("aria-label",t.title);
    c.innerHTML=`<span class="tp-ar"></span><button type="button" class="tp-x" aria-label="닫기">✕</button><div class="tp-art" style="background:${t.bg}">${t.art}</div>
      <div class="tp-bd"><span class="tp-k">${t.kicker}</span><h3>${t.title}</h3><p>${t.body}</p><div class="tp-acts"><button type="button" class="tp-ok">알았어요</button></div></div>`;
    c.querySelector(".tp-x").onclick=close; c.querySelector(".tp-ok").onclick=close;
    document.body.append(k,sp,c); cur={t,el,card:c,spot:sp,catch:k}; place();
    addEventListener("resize",place); addEventListener("scroll",place,true); document.addEventListener("keydown",esc,true);
    setTimeout(()=>{ try{ c.querySelector(".tp-ok").focus({preventScroll:true}); }catch(e){} },50);
  }
  function check(){
    timer=0; if(shown||cur) return; const s=seen();
    for(const t of TIPS){
      if(s.includes(t.id)) continue; if(t.when&&!t.when()) continue;
      const el=[...document.querySelectorAll(t.sel)].find(vis); if(!el||blocked(el)) continue;
      setTimeout(()=>{ if(!shown&&!cur&&vis(el)&&!blocked(el)) show(t,el); },600);   // 화면이 자리 잡은 뒤
      return;
    }
  }
  const kick=()=>{ if(!shown&&!timer) timer=setTimeout(check,400); };
  function start(){ if(!TIPS.length) return; new MutationObserver(kick).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden","open"]}); kick(); }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
  window.FCTPTips={ reset(id){ try{ localStorage.setItem(KEY,JSON.stringify(id?seen().filter(x=>x!==id):[])); }catch(e){} shown=false; kick(); }, list:()=>TIPS.map(t=>t.id) };
})();
