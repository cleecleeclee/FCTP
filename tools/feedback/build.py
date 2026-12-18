#!/usr/bin/env python3
"""태풍FC 피드백 정리 생성기
master.json(비공개 원본) → ① 미팅노트 ② WBS ③ 키노트 ④ 앱용 updates.json
사용: python3 build.py master.json OUT_DIR [REPO_UPDATES_JSON]
분류: #미팅 N(출처) → bucket(u1/u2/…=#업데이트 N, u3=다음 차수 후보, backlog, idea, drop)
"""
import json, sys, html, os, re
src, out = sys.argv[1], sys.argv[2]
repo_updates = sys.argv[3] if len(sys.argv) > 3 else None
M = json.load(open(src)); os.makedirs(out, exist_ok=True)
E = lambda s: html.escape(str(s or ""))
MT = {m["id"]: m for m in M["meetings"]}
UP = {u["id"]: u for u in M["updates"]}
B = M["buckets"]; IT = M["items"]
APP = {"admin": ("관리콘솔", "ad"), "parent": ("보호자 앱", "pa"), "both": ("공통", "bo")}
ST = {"done": ("반영 완료", "ok"), "doing": ("진행 중", "go"), "plan": ("반영 예정", "pl"), "review": ("검토 중", "rv"), "gate": ("승인 필요", "gt")}
by = lambda b: [i for i in IT if i["bucket"] == b]
meet = M["meetings"][-1]
FILE = re.sub(r"[^0-9]", "", meet["date"])
N_M = meet["tag"].replace("#", "").replace(" ", "")

CSS = """
:root{--bg:#fff;--side:#f8fafc;--ink:#0f172a;--ink2:#334155;--mut:#64748b;--line:#e2e8f0;--soft:#f1f5f9}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif;font-size:14.5px;line-height:1.6;-webkit-font-smoothing:antialiased}
.wrap{display:grid;grid-template-columns:236px 1fr;min-height:100vh}
aside{background:var(--side);border-right:1px solid var(--line);padding:24px 16px;position:sticky;top:0;height:100vh;overflow:auto}
aside b{display:block;font-size:15px}aside small{color:var(--mut);font-size:12px}
aside nav{margin-top:18px;display:flex;flex-direction:column;gap:2px}
aside a{color:var(--ink2);text-decoration:none;font-size:13.5px;padding:7px 10px;border-radius:8px}aside a:hover{background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.06)}
main{padding:36px 44px 80px;max-width:1160px}
h1{font-size:26px;margin:0 0 6px;letter-spacing:-.02em}h2{font-size:18px;margin:40px 0 12px;scroll-margin-top:20px}h3{font-size:15px;margin:22px 0 8px}
.meta{color:var(--mut);font-size:13px;display:flex;gap:14px;flex-wrap:wrap}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:18px 20px;box-shadow:0 1px 2px rgba(15,23,42,.05)}
.tldr{border-left:4px solid #2563eb}.tldr ul{margin:6px 0 0;padding-left:18px}.tldr li{margin:3px 0}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.g2{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
.kpi b{font-size:22px;display:block}.kpi span{color:var(--mut);font-size:12.5px}
table{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.05);font-size:13.5px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}th{background:var(--side);font-weight:600;color:var(--ink2);font-size:12.5px;white-space:nowrap}tr:last-child td{border-bottom:0}
td.n{white-space:nowrap;color:var(--mut);font-variant-numeric:tabular-nums}
.t{display:inline-block;font-size:11.5px;font-weight:700;padding:1px 7px;border-radius:5px;line-height:18px;white-space:nowrap;margin:1px 2px 1px 0}
.P0{background:#ffe4e6;color:#be123c}.P1{background:#ffedd5;color:#c2410c}.P2{background:#dbeafe;color:#1d4ed8}.P3,.Px{background:#f1f5f9;color:#475569}
.ad{background:#ede9fe;color:#6d28d9}.pa{background:#dcfce7;color:#15803d}.bo{background:#f1f5f9;color:#334155}
.ok{background:#dcfce7;color:#15803d}.go{background:#dbeafe;color:#1d4ed8}.pl{background:#fef3c7;color:#b45309}.rv{background:#ede9fe;color:#6d28d9}.gt{background:#ffe4e6;color:#be123c}
.tag{background:#0f172a;color:#fff}.tag2{background:#fff;border:1px solid #cbd5e1;color:#334155}
.chg{display:block;font-size:12px;color:#b45309;margin-top:3px}.mut{color:var(--mut);font-size:12.5px}
.note{background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;font-size:13px;color:#92400e}
.flow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.flow .t{font-size:12.5px;padding:4px 10px}.flow i{color:var(--mut);font-style:normal}
.dl{display:inline-flex;gap:6px;margin-top:14px;font-size:13px;font-weight:600;color:#fff;background:var(--ink);padding:8px 14px;border-radius:8px;text-decoration:none;cursor:pointer;border:0;font-family:inherit}
.dl.out{background:#fff;color:var(--ink);border:1px solid var(--line)}
@media (max-width:860px){.wrap{grid-template-columns:1fr}aside{position:static;height:auto}main{padding:24px 18px}.g3,.g2{grid-template-columns:1fr}table{display:block;overflow-x:auto}}
@media print{aside,.dl{display:none}.wrap{display:block}main{padding:0;max-width:none}}
"""
HEAD = lambda t: f'<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(t)}</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">'
DL = lambda fn: f'<button class="dl" onclick="const a=document.createElement(\'a\');a.href=URL.createObjectURL(new Blob([\'<!DOCTYPE html>\'+document.documentElement.outerHTML],{{type:\'text/html\'}}));a.download=\'{fn}\';a.click()">HTML 다운로드</button>'

def chips(i, show_bucket=True):
    s = f'<span class="t {i["prio"] if i["prio"].startswith("P") else "Px"}">{E(i["prio"] if i["prio"]!="-" else "—")}</span>'
    return s

def table(items, cols=("우선", "앱", "기능", "내용", "제기", "근거")):
    rows = []
    for i in items:
        a = APP[i["app"]]
        st = f' <span class="t {ST[i["status"]][1]}">{ST[i["status"]][0]}</span>' if i.get("status") == "done" else ""
        ch = f'<span class="chg">변경: {E(i["change"])}</span>' if i.get("change") else ""
        rows.append(f'<tr><td>{chips(i)}</td><td><span class="t {a[1]}">{a[0]}</span></td><td>{E(i["area"])}</td><td><b>{E(i["title"])}</b>{st}<br><span class="mut">{E(i["desc"])}</span>{ch}</td><td>{E(i["who"])}</td><td class="n">{E(i["ts"])}</td></tr>')
    return "<table><tr>" + "".join(f"<th>{c}</th>" for c in cols) + "</tr>" + "".join(rows) + "</table>"

def hours(uid): return sum(r[2] for d in M["wbs"] if d["update"] == uid for r in d["rows"])

# ---------- ① 미팅노트 ----------
u1, u2, u3 = by("u1"), by("u2"), by("u3")
cnt = {b: len(by(b)) for b in B}
p0 = [i for i in u1 if i["prio"] == "P0"]
changes = [i for i in IT if i.get("change")]
note = HEAD(f'태풍FC 앱 {meet["tag"]} 미팅노트') + f'<style>{CSS}</style></head><body><div class="wrap"><aside><b>{E(meet["tag"])}</b><small>{E(meet["date"])} · {E(M["version"])}</small><nav>' + "".join(f'<a href="#{a}">{n}</a>' for a, n in [("tldr","결론"),("cat","분류 체계"),("chg","v2 변경 사항"),("u1","#업데이트 1차"),("u2","#업데이트 2차"),("u3","3차 후보"),("bl","백로그"),("idea","아이디어"),("drop","제외"),("crit","우선순위 기준"),("spk","발화자별 의견"),("dec","결정 필요"),("pr","운영 원칙")]) + '</nav></aside><main>'
note += f'<h1>태풍FC 앱 {E(meet["tag"])} 미팅노트</h1><div class="meta"><span>일시 {E(meet["date"])}</span><span>{E(meet["title"])}</span><span>근거 {E(meet["source"])}</span></div>{DL(f"태풍앱-{N_M}-미팅노트-{FILE}.html")}'
note += f'''<h2 id="tldr">결론</h2><div class="card tldr"><b>{E(UP["u1"]["tag"])} {E(UP["u1"]["target"])} · {E(UP["u2"]["tag"])} {E(UP["u2"]["target"])} (승인 조건부)</b><ul>
<li><b>문제</b>: 노선을 바꿔도 알림이 안 가고, 알림이 눈에 안 띄며, 누가 확인했는지 알 수 없어 전화·카톡으로 다시 확인합니다.</li>
<li><b>해결</b>: 1차는 알림 발송 버튼·강조·종 모션·개별 확인과 픽업 관리 편의(Code.gs 변경 없음, {len(u1)}건). 2차는 회원가입·로그인을 기반으로 공지별 확인 명단과 리마인드({len(u2)}건).</li>
<li><b>효과</b>: 감독님의 확인 전화가 줄고, 보호자가 놓치는 공지가 명단으로 보이며, 미확인자에게만 다시 알릴 수 있습니다.</li>
<li>차량 GPS·동선 자동 편성은 아이디어로만 관리하고, 계좌번호 항목은 안건에서 뺍니다.</li></ul></div>
<div class="g3" style="margin-top:12px"><div class="card kpi"><b>{cnt["u1"]} · {cnt["u2"]}</b><span>#업데이트 1차 · 2차 항목</span></div><div class="card kpi"><b>{hours("u1")}h · {hours("u2")}h</b><span>예상 작업 시간 (1차 · 2차)</span></div><div class="card kpi"><b>{cnt["u3"]} · {cnt["backlog"]} · {cnt["idea"]} · {cnt["drop"]}</b><span>3차 후보 · 백로그 · 아이디어 · 제외</span></div></div>'''
note += f'''<h2 id="cat">분류 체계</h2><div class="card"><div class="flow"><span class="t tag">#미팅 N</span><i>출처 (미팅 텍스트·카톡)</i><i>→</i><span class="t tag2">#업데이트 1차</span><span class="t tag2">#업데이트 2차</span><span class="t tag2">#업데이트 N차 후보</span><span class="t tag2">백로그</span><span class="t tag2">아이디어</span><span class="t tag2">제외</span></div>
<p class="mut" style="margin:10px 0 0">모든 의견에는 출처 태그(#미팅 1차)와 반영 차수(#업데이트 1차·2차) 두 가지를 붙입니다. 반영이 끝나면 상태를 ‘반영 완료’로 바꾸고, 앱의 ‘업데이트 내역’에 같은 태그로 표시됩니다. 다음 미팅이나 카톡 피드백은 #미팅 2차로 쌓이며, 1차에서 넘어온 항목은 출처 태그를 그대로 유지합니다.</p></div>'''
note += '<h2 id="chg">v2 변경 사항 (기획자 검토 반영)</h2><table><tr><th>항목</th><th>변경 내용</th><th>현재 분류</th></tr>' + "".join(f'<tr><td>{E(i["title"])}</td><td>{E(i["change"])}</td><td><span class="t tag2">{E(B[i["bucket"]])}</span></td></tr>' for i in changes) + "".join(f'<tr><td>{E(i["title"])}</td><td>{"아이디어로만 관리 (WBS 제외)" if i["bucket"]=="idea" else "안건에서 제외: " + E(i["desc"])}</td><td><span class="t tag2">{E(B[i["bucket"]])}</span></td></tr>' for i in by("idea") + by("drop")) + "</table>"
note += f'<h2 id="u1">#업데이트 1차 <span class="mut">목표 {E(UP["u1"]["target"])} · {E(UP["u1"]["summary"])}</span></h2>' + table(u1)
note += f'<h2 id="u2">#업데이트 2차 <span class="mut">목표 {E(UP["u2"]["target"])} · {E(UP["u2"]["summary"])}</span></h2>' + table(u2)
note += '<p class="note" style="margin-top:10px">2차 항목은 보호자 계정·읽음 기록·예약 재알림을 서버에 저장해야 해서 <b>Code.gs 수정이 필요</b>합니다. 지금 원칙이 “Code.gs 변경 금지”라서 결정 D1(승인) 전에는 착수하지 않습니다. 기존 시트 제목 행과 웹앱 주소는 바꾸지 않는 방식으로 설계합니다.</p>'
note += '<h2 id="u3">#업데이트 3차 후보 <span class="mut">1·2차 반응을 본 뒤 결정</span></h2>' + table(u3)
note += '<h2 id="bl">백로그 <span class="mut">정식 배포 이후</span></h2>' + table(by("backlog"))
note += '<h2 id="idea">아이디어 <span class="mut">일정 없이 기록만</span></h2>' + table(by("idea"))
note += '<h2 id="drop">제외</h2>' + table(by("drop"))
note += '''<h2 id="crit">우선순위 기준</h2><table><tr><th>등급</th><th>기준 (하나라도 해당하면)</th><th>반영</th></tr>
<tr><td><span class="t P0">P0</span></td><td>오작동, 핵심 흐름(픽업 확인·알림)을 못 믿게 되는 문제</td><td>즉시, #업데이트 1차</td></tr>
<tr><td><span class="t P1">P1</span></td><td>운영진 반복 업무 감소, 보호자 핵심 기능 개선, 기획자가 우선순위를 올린 항목</td><td>선행 조건이 없으면 1차, 서버 변경이 필요하면 2차</td></tr>
<tr><td><span class="t P2">P2</span></td><td>효과는 있지만 로그인 등 선행 조건이 필요하거나 기준 확인이 필요함</td><td>다음 차수 후보</td></tr>
<tr><td><span class="t P3">P3</span></td><td>정책·비용 결정이 필요하거나 범위가 큼</td><td>백로그</td></tr>
<tr><td><span class="t Px">—</span></td><td>외부 장치·대규모 자동화 등 당장 실행하지 않음 / 안건이 아님</td><td>아이디어 / 제외</td></tr></table>'''
note += '<h2 id="spk">발화자별 의견 (원 미팅)</h2><p class="note">텍스트에 화자 표시가 없어 발화자는 맥락으로 추정했습니다. 아이와 보호자 이름은 적지 않았습니다.</p><div class="g3" style="margin-top:10px">' + "".join(f'<div class="card"><h3 style="margin-top:0">{E(k)}</h3><ul style="margin:0;padding-left:18px">' + "".join(f"<li>{E(x)}</li>" for x in v) + "</ul></div>" for k, v in meet["speakers"].items()) + "</div>"
note += '<h2 id="dec">결정 필요</h2><table><tr><th>#</th><th>내용</th><th>담당</th><th>기한</th></tr>' + "".join(f"<tr><td>{E(a)}</td><td>{E(b)}</td><td>{E(c)}</td><td class='n'>{E(d)}</td></tr>" for a, b, c, d in M["decisions"]) + "</table>"
note += '<h2 id="pr">운영 원칙</h2><table>' + "".join(f"<tr><th style='width:110px'>{E(a)}</th><td>{E(b)}</td></tr>" for a, b in meet["principles"]) + "</table></main></div></body></html>"
open(f"{out}/태풍앱-{N_M}-미팅노트-{FILE}.html", "w").write(note)

# ---------- ② WBS ----------
days = []
for d in M["wbs"]:
    if not days or days[-1][0] != d["day"]: days.append((d["day"], d["update"], d["rows"]))
def bar(r):
    a, b = r[0].split("–"); f = lambda t: int(t[:2]) + int(t[3:]) / 60
    L = (f(a) - 9) / 10 * 100; W = (f(b) - f(a)) / 10 * 100
    return f'<div class="bar {r[4]}" style="left:{L:.2f}%;width:{W:.2f}%" title="{E(r[0])} {E(r[1])}"><span>{E(r[1].split(" ")[0] if re.match(r"u\d-\d+", r[1]) else r[1][:14])}</span></div>'
wcss = CSS + """
.gantt{background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 1px 2px rgba(15,23,42,.05);overflow:hidden}
.gh,.gr{display:grid;grid-template-columns:120px 1fr;border-bottom:1px solid var(--line)}.gr:last-child{border-bottom:0}
.gh div:first-child,.gr .d{padding:8px 12px;font-size:12.5px;font-weight:600;background:var(--side);border-right:1px solid var(--line)}
.hrs{position:relative;display:grid;grid-template-columns:repeat(10,1fr)}.hrs span{font-size:11px;color:var(--mut);padding:8px 0 8px 4px;border-left:1px solid var(--line)}
.lane{position:relative;height:44px;background:repeating-linear-gradient(90deg,transparent 0 calc(10% - 1px),#f1f5f9 calc(10% - 1px) 10%)}
.bar{position:absolute;top:8px;height:28px;border-radius:6px;font-size:11px;font-weight:700;display:flex;align-items:center;padding:0 6px;overflow:hidden;white-space:nowrap;border:1px solid}
.bar.plan{background:#dbeafe;border-color:#93c5fd;color:#1e40af}.bar.done{background:#dcfce7;border-color:#86efac;color:#166534}.bar.gate{background:#ffe4e6;border-color:#fda4af;color:#9f1239}
.ms{font-size:12px;font-weight:700;padding:3px 8px;border-radius:6px;background:#0f172a;color:#fff;margin-left:6px}
.sep{grid-column:1/-1;padding:7px 12px;font-size:12px;font-weight:800;background:#0f172a;color:#fff;letter-spacing:.02em}
.lg{display:flex;gap:12px;font-size:12px;color:var(--mut);margin:8px 0}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-2px;margin-right:4px;border:1px solid}
"""
w = HEAD("태풍FC 앱 업데이트 WBS") + f"<style>{wcss}</style></head><body><main style='max-width:1200px;margin:0 auto'>"
w += f'<h1>태풍FC 앱 업데이트 WBS</h1><div class="meta"><span>기준 {E(meet["tag"])} ({E(meet["date"])})</span><span>{E(M["version"])}</span><span>시간은 예상치 (1일 = 10:00~18:00 작업 기준)</span></div>{DL("태풍앱-업데이트-WBS-" + FILE + ".html")}'
w += f'''<h2>결론</h2><div class="g3"><div class="card kpi"><b>{E(UP["u1"]["tag"])} · {E(UP["u1"]["target"])}</b><span>{len(u1)}건 · 예상 {hours("u1")}h · Code.gs 변경 없음 · 감독 승인 시 배포</span></div>
<div class="card kpi"><b>{E(UP["u2"]["tag"])} · {E(UP["u2"]["target"])}</b><span>{len(u2)}건 · 예상 {hours("u2")}h · D1(Code.gs 수정) 승인이 조건</span></div>
<div class="card kpi"><b>정식 배포 공지 · 1/6 이후</b><span>1~2주 테스트(12/18~1/4) 뒤, 2차 반영 결과를 보고 감독님이 결정</span></div></div>'''
w += '<h2>시간표 (간트)</h2><div class="lg"><span><i style="background:#dbeafe;border-color:#93c5fd"></i>개발·테스트</span><span><i style="background:#dcfce7;border-color:#86efac"></i>완료</span><span><i style="background:#ffe4e6;border-color:#fda4af"></i>승인·결정 (사람)</span></div><div class="gantt"><div class="gh"><div>날짜</div><div class="hrs">' + "".join(f"<span>{h}시</span>" for h in range(9, 19)) + "</div></div>"
cur = None
for day, uid, rows in days:
    if uid != cur:
        cur = uid; w += f'<div class="gr"><div class="sep">{E(UP[uid]["tag"])} — {E(UP[uid]["summary"])}</div></div>'
    w += f'<div class="gr"><div class="d">{E(day)}</div><div class="lane">' + "".join(bar(r) for r in rows) + "</div></div>"
w += "</div>"
w += '<h2>상세 WBS</h2><table><tr><th>차수</th><th>날짜</th><th>시간</th><th>작업</th><th>시간(h)</th><th>담당</th><th>상태</th></tr>'
for d in M["wbs"]:
    for r in d["rows"]:
        w += f'<tr><td><span class="t tag2">{E(UP[d["update"]]["tag"])}</span></td><td class="n">{E(d["day"])}</td><td class="n">{E(r[0])}</td><td>{E(r[1])}</td><td class="n">{r[2]}</td><td>{E(r[3])}</td><td><span class="t {ST[r[4]][1]}">{ST[r[4]][0]}</span></td></tr>'
w += f'<tr><td colspan="4" style="text-align:right"><b>합계</b></td><td class="n"><b>{hours("u1")+hours("u2")}</b></td><td colspan="2" class="mut">1차 {hours("u1")}h · 2차 {hours("u2")}h</td></tr></table>'
w += '<h2>전제·위험</h2><div class="card"><ul style="margin:0;padding-left:18px">' + "".join(f"<li>{x}</li>" for x in [
 "모든 배포는 화면 캡처 확인과 <b>감독·기획자 승인</b> 후 진행합니다. 승인이 늦어지면 일정이 그만큼 밀립니다.",
 "<b>D1(Code.gs 수정) 승인이 12/26까지 나지 않으면</b> 2차 전체가 미뤄집니다. 그동안 3차 후보 중 서버 변경이 필요 없는 항목을 먼저 진행할 수 있습니다.",
 "Code.gs 새 버전 배포는 시트 소유자 계정으로만 할 수 있습니다(웹앱 주소 유지).",
 "실기기 확인(아이폰 홈 화면 앱 푸시, 안드로이드, 카톡 인앱)은 보호자·감독님 기기로 따로 해야 합니다.",
 "u1-10 템플릿은 PD님 과거 안내문(D4)이 늦게 오면 ‘보낸 알림 불러오기’만 먼저 배포합니다.",
 "12/25(금)·1/1(금) 공휴일은 작업일에서 뺐습니다."]) + "</ul></div></main></body></html>"
open(f"{out}/태풍앱-업데이트-WBS-{FILE}.html", "w").write(w)

# ---------- ③ 키노트 ----------
def li(items, n=6): return "".join(f'<li><span class="k {i["prio"] if i["prio"].startswith("P") else "Px"}">{E(i["prio"])}</span><div><b>{E(i["title"])}</b><p>{E(i.get("pdesc") if False else i["desc"])}</p></div></li>' for i in items[:n])
alerts = [i for i in u1 if i["area"] == "알림"]; ops = [i for i in u1 if i["area"] != "알림" and i["status"] != "done"]
S = []
S.append(f'''<section class="s cover"><div class="eyebrow">TAEPOONG FC · APP UPDATE</div><h1>보내 주신 의견,<br><em>이렇게 바뀝니다</em></h1><p class="lead">{E(meet["tag"])} ({E(meet["date"])}) → {E(UP["u1"]["tag"])} · {E(UP["u2"]["tag"])}</p><div class="cv-tags"><span>알림을 확실하게</span><span>픽업 관리를 쉽게</span><span>누가 봤는지까지</span></div></section>''')
S.append(f'''<section class="s"><div class="eyebrow">한 장 요약</div><h2>세 가지가 달라집니다</h2><div class="three">
<div class="c"><div class="num">1</div><h3>알림이 확실하게</h3><p>노선이 바뀌면 [알림 발송] 한 번으로 보호자에게 전달. 우천·긴급은 크게 보이고, 확인할 때까지 종이 흔들립니다.</p><span class="when">#업데이트 1차 · {E(UP["u1"]["target"][5:].replace("-","/"))}</span></div>
<div class="c"><div class="num">2</div><h3>픽업 관리가 쉽게</h3><p>개인 픽업을 픽업관리에서 바로 지정, 1·2호차 색 구분, 대회 유니폼 색 강조, 이전 안내 불러오기.</p><span class="when">#업데이트 1차 · {E(UP["u1"]["target"][5:].replace("-","/"))}</span></div>
<div class="c"><div class="num">3</div><h3>누가 봤는지까지</h3><p>회원가입·로그인 후 공지마다 확인 완료/확인 안 함이 보이고, 안 본 분께만 다시 알립니다.</p><span class="when">#업데이트 2차 · {E(UP["u2"]["target"][5:].replace("-","/"))} (승인 조건부)</span></div></div></section>''')
S.append('''<section class="s"><div class="eyebrow">문제 인식 · 미팅에서 나온 이야기</div><h2>“바뀐 걸 아셨나?”를 매번 전화로 확인합니다</h2><div class="quotes">
<blockquote>“픽업 시간을 바꿨는데<br>알림이 안 가요”<cite>운영진</cite></blockquote><blockquote>“알림이 와도 앱 화면에<br>바로 안 떠요”<cite>보호자</cite></blockquote>
<blockquote>“우천 알림은<br>더 크게 보였으면”<cite>보호자</cite></blockquote><blockquote>“보셨는지 안 보셨는지<br>몰라서 전화해요”<cite>운영진</cite></blockquote></div>
<p class="foot">→ 핵심은 <b>보냈다</b>가 아니라 <b>확인했다</b>까지 닿게 하는 것</p></section>''')
S.append('''<section class="s"><div class="eyebrow">정리 방식</div><h2>모든 의견에 태그 두 개를 붙입니다</h2><div class="flowbig"><div class="fb src"><small>출처</small><b>#미팅 1차</b><span>미팅 녹음 텍스트 · 카톡 대화</span></div><div class="arr">→</div>
<div class="fb"><small>반영 차수</small><b>#업데이트 1차</b><span>바로 할 수 있는 것</span></div><div class="fb"><small>반영 차수</small><b>#업데이트 2차</b><span>회원가입이 필요한 것</span></div><div class="fb mute"><small>보관</small><b>3차 후보 · 백로그<br>아이디어 · 제외</b><span>일정 없이 기록</span></div></div>
<p class="foot">반영되면 앱의 <b>‘업데이트 내역’</b>에 같은 태그로 표시되고, 새 소식은 빨간 숫자로 알려 드립니다.</p></section>''')
S.append(f'''<section class="s"><div class="eyebrow">#업데이트 1차 · 알림</div><h2>알림이 <em>눈에 띄고</em>, 확인까지 이어지게</h2><div class="split"><ul class="list">{li(alerts)}</ul>
<div class="mock phone"><div class="ph-top"><span>☰ 메뉴</span><b>픽업 시간표</b><span class="bell shake">🔔<i>2</i></span></div><div class="ph-alert rain"><b>☔ 우천 · 오늘 상계점 실내풋살장으로 변경</b><span>15:10 · 확인하기</span></div><div class="ph-alert"><b>픽업 시간 변경 · 수요일 1호차 15:20</b><span>15:02 · 확인하기</span></div><div class="ph-note">하나씩 확인하면 숫자가 줄어요</div></div></div></section>''')
S.append(f'''<section class="s"><div class="eyebrow">#업데이트 1차 · 픽업·일정·공지</div><h2>운영진의 반복 작업을 줄입니다</h2><div class="split"><ul class="list">{li(ops)}</ul>
<div class="mock"><div class="mk-h">픽업관리 · 수요일</div><div class="mk-row"><span class="car c1">1호차</span>15:10 상계역 · 아이 A<span class="sw">개인 픽업</span></div><div class="mk-row"><span class="car c2">2호차</span>15:25 별가람역 · 아이 B<span class="sw on">개인 픽업 ✓</span></div>
<button class="mk-btn">변경 알림 발송</button><div class="mk-h" style="margin-top:18px">12/27(토) 연습경기</div><div class="uni"><span class="jersey">👕</span><b>유니폼 파랑</b><small>칸 전체를 파란 배경으로</small></div></div></div></section>''')
S.append(f'''<section class="s"><div class="eyebrow">#업데이트 2차 · 회원가입·로그인</div><h2>가입할 때 한 번만 입력하면 끝</h2><div class="steps">
<div class="st"><b>1</b><h3>가입</h3><p>아이 이름 + 보호자 연락처로 간단하게</p></div><div class="st"><b>2</b><h3>정보 직접 입력</h3><p>주소 · 유니폼 사이즈 · 키·몸무게 · 수업 요일·시간</p></div>
<div class="st"><b>3</b><h3>프로필 사진</h3><p>동의 후 등록, 관리자만 보관</p></div><div class="st"><b>4</b><h3>로그인</h3><p>내 아이 알림·확인 기록이 계정에 남음</p></div></div>
<p class="foot">감독님·PD님이 매번 사이즈와 주소를 물어볼 필요가 없어집니다.</p></section>''')
S.append('''<section class="s"><div class="eyebrow">#업데이트 2차 · 확인 현황</div><h2>공지마다 <em>누가 확인했는지</em> 바로 보입니다</h2><div class="split"><ul class="list plain"><li><div><b>공지·알림마다 확인 명단</b><p>관리자 콘솔에서 보낸 즉시 확인 완료와 확인 안 함이 나뉩니다.</p></div></li><li><div><b>확인 안 함에게만 리마인드</b><p>버튼 하나로 안 본 계정에만 다시 알림을 보냅니다.</p></div></li><li><div><b>요청 확인이 늦으면 감독님께 재알림</b><p>결석·지각 요청을 놓치지 않습니다.</p></div></li></ul>
<div class="mock"><div class="mk-h">☔ 우천 장소 변경 · 12/20 15:00</div><div class="rd"><span class="ok">확인 완료 2</span>CCC, DDD</div><div class="rd"><span class="no">확인 안 함 2</span>AAA, BBB</div><button class="mk-btn">확인 안 한 2명에게 리마인드 발송</button><p class="mk-n">예시 이름은 가상입니다.</p></div></div></section>''')
gant = "".join(f'<div class="tl-d {uid}"><b>{E(day.split(" ")[0])}</b><span>{E(day.split(" ")[1])}</span><p>{E(" · ".join(r[1].split(" ",1)[-1] if re.match(r"u\d-\d+", r[1]) else r[1] for r in rows)[:46])}…</p></div>' for day, uid, rows in days)
S.append(f'''<section class="s"><div class="eyebrow">일정</div><h2>12/24 1차 배포 → 1/5 2차 배포 (승인 조건부)</h2><div class="tl">{gant}</div>
<div class="tl-k"><span class="u1">#업데이트 1차 · {hours("u1")}h</span><span class="u2">#업데이트 2차 · {hours("u2")}h</span><span>각 차수 마지막 날 = 감독·기획자 승인 후 배포</span></div></section>''')
S.append(f'''<section class="s"><div class="eyebrow">그다음</div><h2>당장 하지 않는 것도 기록해 둡니다</h2><div class="four">
<div class="c"><h3>3차 후보</h3><ul>{"".join(f"<li>{E(i['title'])}</li>" for i in u3)}</ul></div><div class="c"><h3>백로그</h3><ul>{"".join(f"<li>{E(i['title'])}</li>" for i in by("backlog"))}</ul></div>
<div class="c"><h3>아이디어</h3><ul>{"".join(f"<li>{E(i['title'])}</li>" for i in by("idea"))}</ul></div><div class="c mute"><h3>제외</h3><ul>{"".join(f"<li>{E(i['title'])}<br><small>{E(i['desc'])}</small></li>" for i in by("drop"))}</ul></div></div></section>''')
S.append('<section class="s"><div class="eyebrow">결정이 필요합니다</div><h2>이 네 가지가 정해지면 일정대로 갑니다</h2><table class="dt">' + "".join(f"<tr><td><b>{E(a)}</b></td><td>{E(b)}</td><td>{E(c)}</td><td>{E(d)}</td></tr>" for a, b, c, d in M["decisions"]) + '</table></section>')
S.append('''<section class="s end"><div class="eyebrow">앞으로</div><h2>의견은 계속 이렇게 받습니다</h2><div class="steps"><div class="st"><b>1</b><h3>보내기</h3><p>카톡 · 미팅 · [감독님께 알리기]</p></div><div class="st"><b>2</b><h3>정리</h3><p>#미팅 N 태그로 모아 우선순위 분류</p></div><div class="st"><b>3</b><h3>반영</h3><p>#업데이트 N차로 개발 · 감독님 승인</p></div><div class="st"><b>4</b><h3>확인</h3><p>앱 ‘업데이트 내역’의 빨간 숫자</p></div></div></section>''')
kcss = """
*{box-sizing:border-box}body{margin:0;background:#eef2f7;font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased}
.deck{display:flex;flex-direction:column;align-items:center;gap:24px;padding:24px 0 60px}
.fit{width:calc(1280px*var(--z));height:calc(720px*var(--z))}
.s{width:1280px;height:720px;transform:scale(var(--z));transform-origin:0 0;background:#fff;border-radius:18px;box-shadow:0 1px 3px rgba(15,23,42,.08),0 12px 32px rgba(15,23,42,.06);padding:64px 72px;position:relative;overflow:hidden}
.s::after{content:attr(data-n);position:absolute;right:28px;bottom:22px;font-size:13px;color:#94a3b8;font-weight:600}
.eyebrow{font-size:15px;font-weight:700;color:#2563eb;letter-spacing:.02em;margin-bottom:14px}
h1{font-size:76px;line-height:1.12;margin:0;letter-spacing:-.035em;font-weight:850}h2{font-size:42px;margin:0 0 34px;letter-spacing:-.03em;font-weight:800;line-height:1.25}
em{font-style:normal;color:#2563eb}.lead{font-size:22px;color:#475569;margin:26px 0 0}
.cover{background:radial-gradient(900px 500px at 100% 0,#dbeafe 0,transparent 60%),#fff;display:flex;flex-direction:column;justify-content:center}
.cv-tags{display:flex;gap:10px;margin-top:40px}.cv-tags span{font-size:18px;font-weight:700;padding:10px 18px;border-radius:999px;background:#0f172a;color:#fff}.cv-tags span:nth-child(2){background:#2563eb}.cv-tags span:nth-child(3){background:#facc15;color:#0f172a}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}.three .c,.four .c{border:1px solid #e2e8f0;border-radius:16px;padding:28px;box-shadow:0 1px 2px rgba(15,23,42,.04);position:relative}
.num{width:44px;height:44px;border-radius:12px;background:#0f172a;color:#fff;font-weight:800;font-size:22px;display:grid;place-items:center;margin-bottom:18px}
.c h3{font-size:24px;margin:0 0 10px}.c p{font-size:17px;color:#475569;line-height:1.6;margin:0 0 54px}.when{position:absolute;left:28px;bottom:24px;font-size:13.5px;font-weight:700;color:#2563eb;background:#eff6ff;padding:5px 10px;border-radius:6px}
.quotes{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}blockquote{margin:0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:28px 22px;font-size:21px;font-weight:700;line-height:1.5;min-height:210px;display:flex;flex-direction:column;justify-content:space-between}
cite{font-style:normal;font-size:14px;color:#64748b;font-weight:600}.foot{position:absolute;left:72px;bottom:56px;font-size:21px;color:#334155;margin:0}
.flowbig{display:flex;align-items:stretch;gap:14px}.fb{flex:1;border:1px solid #e2e8f0;border-radius:16px;padding:24px;display:flex;flex-direction:column;gap:8px}.fb small{font-size:13px;color:#64748b;font-weight:700}.fb b{font-size:24px}.fb span{font-size:15px;color:#475569}
.fb.src{background:#0f172a;color:#fff;border-color:#0f172a}.fb.src small,.fb.src span{color:#cbd5e1}.fb.mute{background:#f8fafc}.arr{display:grid;place-items:center;font-size:34px;color:#94a3b8}
.split{display:grid;grid-template-columns:1.15fr .85fr;gap:36px;align-items:start}
.list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}.list li{display:flex;gap:14px;align-items:flex-start}.list b{font-size:19px}.list p{margin:3px 0 0;font-size:15px;color:#475569;line-height:1.5}
.list.plain li{padding:16px 18px;border:1px solid #e2e8f0;border-radius:14px}
.k{flex:none;font-size:12px;font-weight:800;padding:3px 8px;border-radius:6px;margin-top:3px}.P0{background:#ffe4e6;color:#be123c}.P1{background:#ffedd5;color:#c2410c}.P2{background:#dbeafe;color:#1d4ed8}.Px{background:#f1f5f9;color:#475569}
.mock{border:1px solid #e2e8f0;border-radius:18px;padding:22px;background:#f8fafc;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.phone{border-radius:28px;background:#fff;border:8px solid #0f172a;padding:16px}
.ph-top{display:flex;align-items:center;justify-content:space-between;font-size:14px;margin-bottom:14px}.ph-top span:first-child{border:1px solid #0f172a;border-radius:8px;padding:5px 9px;font-size:12px}
.bell{position:relative;font-size:24px}.bell i{position:absolute;top:-6px;right:-10px;background:#e11d48;color:#fff;font-style:normal;font-size:11px;font-weight:800;border-radius:999px;padding:0 6px;line-height:18px}
.shake{display:inline-block;animation:sh 1.2s ease-in-out infinite;transform-origin:50% 0}@keyframes sh{0%,50%,100%{transform:rotate(0)}10%,30%{transform:rotate(14deg)}20%,40%{transform:rotate(-14deg)}}
.ph-alert{border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:10px;display:flex;flex-direction:column;gap:4px}.ph-alert b{font-size:15px}.ph-alert span{font-size:12.5px;color:#64748b}
.ph-alert.rain{background:#eff6ff;border-color:#93c5fd}.ph-alert.rain b{font-size:17px;color:#1d4ed8}.ph-note{font-size:12.5px;color:#64748b;text-align:center;margin-top:4px}
.mk-h{font-size:14px;font-weight:800;color:#334155;margin-bottom:10px}.mk-row{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:8px;font-size:14.5px}
.car{font-size:12px;font-weight:800;padding:3px 8px;border-radius:6px;color:#fff}.c1{background:#2563eb}.c2{background:#ea580c}
.sw{margin-left:auto;font-size:12px;font-weight:700;border:1px solid #cbd5e1;border-radius:999px;padding:3px 10px;color:#64748b}.sw.on{background:#0f172a;border-color:#0f172a;color:#fff}
.mk-btn{width:100%;margin-top:8px;border:0;border-radius:10px;background:#0f172a;color:#fff;font:700 15px inherit;font-family:inherit;padding:12px}
.uni{display:flex;align-items:center;gap:12px;background:#1d4ed8;color:#fff;border-radius:12px;padding:14px 16px}.uni .jersey{font-size:30px;filter:hue-rotate(190deg) saturate(3)}.uni b{font-size:20px}.uni small{margin-left:auto;font-size:12px;opacity:.85}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.st{border:1px solid #e2e8f0;border-radius:16px;padding:26px 22px;position:relative}.st b{width:38px;height:38px;border-radius:50%;background:#2563eb;color:#fff;display:grid;place-items:center;font-size:18px;margin-bottom:14px}.st h3{font-size:22px;margin:0 0 8px}.st p{font-size:16px;color:#475569;margin:0;line-height:1.5}
.rd{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:8px;font-size:16px;font-weight:600}.rd .ok,.rd .no{font-size:12.5px;font-weight:800;padding:3px 9px;border-radius:6px}.rd .ok{background:#dcfce7;color:#15803d}.rd .no{background:#ffe4e6;color:#be123c}
.mk-n{font-size:12px;color:#94a3b8;margin:8px 0 0}
.tl{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.tl-d{border:1px solid #e2e8f0;border-radius:12px;padding:12px 12px 14px;border-top:5px solid #93c5fd}.tl-d.u2{border-top-color:#a78bfa}
.tl-d b{font-size:19px}.tl-d span{font-size:12.5px;color:#64748b;margin-left:4px}.tl-d p{font-size:12.5px;color:#475569;margin:6px 0 0;line-height:1.45}
.tl-k{display:flex;gap:16px;margin-top:18px;font-size:14px;color:#64748b}.tl-k span{padding-left:16px;position:relative}.tl-k .u1::before,.tl-k .u2::before{content:"";position:absolute;left:0;top:4px;width:10px;height:10px;border-radius:3px;background:#93c5fd}.tl-k .u2::before{background:#a78bfa}
.four{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.four .c h3{font-size:20px}.four ul{margin:0;padding-left:18px;font-size:15px;color:#334155;line-height:1.55}.four li{margin-bottom:6px}.four small{color:#64748b;font-size:12.5px}.four .mute{background:#f8fafc}
.dt{width:100%;border-collapse:separate;border-spacing:0;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;font-size:17px}.dt td{padding:16px 18px;border-bottom:1px solid #e2e8f0;vertical-align:top}.dt tr:last-child td{border-bottom:0}.dt td:first-child{width:70px;color:#2563eb}.dt td:nth-child(3),.dt td:nth-child(4){white-space:nowrap;color:#64748b;font-size:15px}
.end{background:radial-gradient(800px 420px at 0 100%,#fef9c3 0,transparent 60%),#fff}
.bar{position:fixed;right:18px;bottom:18px;display:flex;gap:8px;z-index:9}.bar button{font:600 13px inherit;font-family:inherit;border:1px solid #e2e8f0;background:#fff;border-radius:8px;padding:8px 12px;cursor:pointer;box-shadow:0 1px 2px rgba(15,23,42,.06)}.bar .pri{background:#0f172a;color:#fff;border-color:#0f172a}
body.pres{background:#0f172a;overflow:hidden}body.pres .deck{padding:0;gap:0;height:100vh;justify-content:center}body.pres .fit{display:none}body.pres .fit.cur{display:block}
@media (prefers-reduced-motion:reduce){.shake{animation:none}}
@media print{@page{size:1280px 720px;margin:0}body{background:#fff}.deck{padding:0;gap:0}.fit{width:1280px;height:720px;break-after:page}.s{transform:none;border-radius:0;box-shadow:none}.bar{display:none}}
"""
fn = f"태풍앱-업데이트-키노트-{FILE}.html"
k = HEAD("태풍FC 앱 업데이트 키노트") + f"<style>{kcss}</style></head><body><div class='deck'>" + "".join(f'<div class="fit">{s.replace("<section class=\"s", f"<section data-n=\"{n+1} / {len(S)}\" class=\"s",1)}</div>' for n, s in enumerate(S)) + "</div>"
k += f'''<div class="bar"><button onclick="pres()">발표 모드 (←→)</button><button onclick="print()">PDF로 저장</button><button class="pri" onclick="const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['<!DOCTYPE html>'+document.documentElement.outerHTML],{{type:'text/html'}}));a.download='{fn}';a.click()">HTML 다운로드</button></div>
<script>const F=[...document.querySelectorAll('.fit')];let c=0;
function fit(){{const p=document.body.classList.contains('pres');const z=p?Math.min(innerWidth/1280,innerHeight/720):Math.min(1,(innerWidth-32)/1280);document.documentElement.style.setProperty('--z',z)}}
function show(i){{c=Math.max(0,Math.min(F.length-1,i));F.forEach((f,j)=>f.classList.toggle('cur',j===c))}}
function pres(){{document.body.classList.add('pres');show(c);fit();document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen().catch(()=>{{}})}}
addEventListener('keydown',e=>{{if(!document.body.classList.contains('pres'))return;if(['ArrowRight','PageDown',' '].includes(e.key))show(c+1);if(['ArrowLeft','PageUp'].includes(e.key))show(c-1);if(e.key==='Escape'){{document.body.classList.remove('pres');fit()}}}});
addEventListener('click',e=>{{if(document.body.classList.contains('pres')&&!e.target.closest('.bar'))show(c+(e.clientX>innerWidth/3?1:-1))}});
document.addEventListener('fullscreenchange',()=>{{if(!document.fullscreenElement){{document.body.classList.remove('pres');fit()}}}});addEventListener('resize',fit);fit();</script></body></html>'''
open(f"{out}/{fn}", "w").write(k)

# ---------- ④ 앱용 updates.json (공개: 반영 차수 항목만, 발화자·근거 제외) ----------
pub = {"_note": "앱 '업데이트 내역' 데이터 (build.py가 비공개 master.json에서 생성). meeting=출처 태그, update=반영 차수. 이 파일을 직접 고쳐도 됩니다. status: done·doing·plan·review",
       "meetings": [{"id": m["id"], "tag": m["tag"], "date": m["date"], "title": m["title"]} for m in M["meetings"]],
       "updates": [{k2: u[k2] for k2 in ("id", "tag", "target", "summary", "psummary") if k2 in u} for u in M["updates"]],
       "items": [{k2: i[k2] for k2 in ("id", "meeting", "bucket", "app", "area", "cat", "status", "prio", "title", "before", "after", "pbefore", "pafter", "desc", "pdesc") if k2 in i} for i in IT if i["bucket"] in UP]}
for i in pub["items"]: i["update"] = i.pop("bucket")
if repo_updates: json.dump(pub, open(repo_updates, "w"), ensure_ascii=False, indent=1)
print("ok", len(S), "slides", hours("u1"), hours("u2"))
