/**
 * 태풍축구클럽 픽업 노선 — 관리자 저장용 Apps Script
 *
 * 설치 (시트 소유자가 1회):
 *  1) 구글시트 → 확장 프로그램 → Apps Script → 이 코드 전체를 붙여넣고 저장
 *  2) 시트를 새로고침 → 상단 메뉴 [픽업 관리] → [관리자 비밀번호 설정]
 *  3) Apps Script 편집기 → 배포 → 새 배포 → 유형: 웹 앱
 *       실행 사용자: 나 / 액세스 권한: 모든 사용자 → 배포 → 권한 승인
 *  4) 표시되는 웹 앱 URL(…/exec)을 index.html 의 WRITE_URL 에 넣기
 *
 * 동작:
 *  - 관리자 화면이 비밀번호와 함께 요청을 보내면 정류장/노선/명단/변경 탭을 읽거나 저장합니다.
 *  - 저장 전에 시트가 그사이 바뀌었는지 비교하고, 바뀌었으면 저장하지 않습니다 (덮어쓰기 방지).
 *  - 모든 저장은 _저장기록 탭에 시간·탭·행 수를 남깁니다.
 *  - '일정' 탭(대회·행사)은 없으면 처음 읽을 때 자동으로 만듭니다.
 *  - 보호자 연락처 등 개인정보는 이 시트(링크 공개)가 아니라 별도 비공개 시트의 '회원정보' 탭에 둡니다.
 *    메뉴 [픽업 관리 → 회원 개인정보 시트 만들기]로 1회 생성 → 관리자 비밀번호로만 읽고 씁니다.
 *
 * 변경 기록: 저장할 때마다 누가(로그인 시 입력한 이름)·언제·어느 탭의 어떤 행을 추가/수정/삭제했는지
 *   비공개 시트의 '변경로그' 탭에 남깁니다. 회원정보(연락처 등)는 값 없이 바뀐 항목 이름만 남깁니다.
 * 알림 발송(푸시): Firebase Cloud Messaging(무료). 메뉴 [픽업 관리 → 푸시 ①②③]으로 1회 설정.
 *   보호자 앱에서 '알림 받기'를 누른 기기 토큰은 비공개 시트의 '알림구독' 탭에 저장됩니다.
 * 보호자 요청: 보호자 앱의 [감독님께 알리기](결석·지각·개인픽업·참여·불참)는 비공개 시트 '보호자요청' 탭에 쌓이고,
 *   관리자 콘솔에서 '요청 알림 받기'를 켠 관리자 기기로 푸시가 갑니다. 시간표 반영은 관리자가 확인 후 콘솔에서 합니다.
 *
 * 코드 수정 후 반영: 배포 → 배포 관리 → (연필) 편집 → 버전: 새 버전 → 배포  (URL은 그대로 유지)
 */

const TABS = ['정류장', '노선', '명단', '변경', '일정'];
const PRIVATE_TAB = '회원정보';
const LOG_TAB = '_저장기록';
const CHANGE_TAB = '변경로그';   // 비공개 시트
const SUBS_TAB = '알림구독';     // 비공개 시트
const REQ_TAB = '보호자요청';    // 비공개 시트
const PRIV_HEADERS = {
  '변경로그': ['시각', '관리자', '탭', '작업', '대상', '내용'],
  '알림구독': ['토큰', '등록일', '마지막 확인', '기기', '상태', '대상'],
  '보호자요청': ['번호', '접수 시각', '상태', '아이', '날짜', '유형', '회차', '일정', '메모', '보낸 사람', '연락처 끝4', '처리자', '처리 시각', '알림토큰'],
  '알림기록': ['시각', '대상', '제목', '내용', '링크', '보낸 사람', '결과']
};
const NOTI_TAB = '알림기록';
const TOKEN_RE = /^[A-Za-z0-9_:\-]{20,4096}$/;
const REQ_TYPES = ['결석', '지각', '개인픽업', '참여', '불참'];
/** 행을 구분하는 열 (변경 기록의 '대상') */
const KEYS = {
  '정류장': ['정류장'], '노선': ['요일', '회차', '정류장'], '명단': ['이름'],
  '변경': ['시작일', '이름', '유형', '회차'], '일정': ['날짜', '제목'], '회원정보': ['이름']
};
const HEADERS = {
  '일정': ['날짜', '종료일', '유형', '제목', '시작', '종료', '장소', '대상', '집합', '준비물', '참가', '메모'],
  '회원정보': ['이름', '반', '생년', '보호자', '연락처', '회비', '유니폼', '메모']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('픽업 관리')
    .addItem('관리자 비밀번호 설정', 'setAdminKey')
    .addItem('회원 개인정보 시트 만들기 (비공개)', 'createPrivateSheet')
    .addSeparator()
    .addItem('푸시 ① Firebase 웹 앱 설정 붙여넣기', 'setPushWebConfig')
    .addItem('푸시 ② 웹 푸시 인증서(공개 키) 붙여넣기', 'setPushVapid')
    .addItem('푸시 ③ 서비스 계정 키(JSON) 붙여넣기', 'setPushServiceAccount')
    .addItem('푸시 설정 상태 보기', 'showPushStatus')
    .addItem('푸시 ④ 외부 발송 권한 허용 (처음 한 번)', 'authorizePush')
    .addToUi();
}

function createPrivateSheet() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const cur = props.getProperty('PRIVATE_ID');
  if (cur) {
    try { ui.alert('이미 있습니다: ' + SpreadsheetApp.openById(cur).getUrl()); return; } catch (e) { /* 지워졌으면 새로 생성 */ }
  }
  const ps = SpreadsheetApp.create('태풍FC 회원정보 (비공개)');
  const sh = ps.getSheets()[0];
  sh.setName(PRIVATE_TAB);
  sh.getRange(1, 1, 1, HEADERS[PRIVATE_TAB].length).setValues([HEADERS[PRIVATE_TAB]]);
  props.setProperty('PRIVATE_ID', ps.getId());
  ui.alert('비공개 시트를 만들었습니다. 링크 공유를 켜지 마세요.\n' + ps.getUrl());
}

function privateSS() {
  const id = PropertiesService.getScriptProperties().getProperty('PRIVATE_ID');
  if (!id) return null;
  try { return SpreadsheetApp.openById(id); } catch (e) { return null; }
}

/** 비공개 시트가 없으면 만들어서 반환 (변경 기록·알림 구독용) */
function ensurePrivateSS() {
  let ps = privateSS();
  if (ps) return ps;
  ps = SpreadsheetApp.create('태풍FC 회원정보 (비공개)');
  const sh = ps.getSheets()[0];
  sh.setName(PRIVATE_TAB);
  sh.getRange(1, 1, 1, HEADERS[PRIVATE_TAB].length).setValues([HEADERS[PRIVATE_TAB]]);
  PropertiesService.getScriptProperties().setProperty('PRIVATE_ID', ps.getId());
  return ps;
}

function privTab(name) {
  const ps = ensurePrivateSS();
  let sh = ps.getSheetByName(name);
  if (!sh) {
    sh = ps.insertSheet(name);
    sh.getRange(1, 1, 1, PRIV_HEADERS[name].length).setNumberFormat('@').setValues([PRIV_HEADERS[name]]);
    sh.setFrozenRows(1);
  } else {
    // 열이 새로 늘어난 경우 제목줄 보충
    const H = PRIV_HEADERS[name], have = sh.getLastColumn();
    if (H && have < H.length) sh.getRange(1, have + 1, 1, H.length - have).setNumberFormat('@').setValues([H.slice(have)]);
  }
  return sh;
}

/** 탭 이름 → 시트. '일정'은 없으면 만들고, '회원정보'는 비공개 시트에서 찾음 */
function sheetOf(ss, name) {
  if (name === PRIVATE_TAB) {
    const ps = privateSS();
    if (!ps) throw new Error('회원 개인정보 시트가 없습니다. 시트 메뉴 [픽업 관리 → 회원 개인정보 시트 만들기]를 먼저 실행하세요.');
    let sh = ps.getSheetByName(PRIVATE_TAB);
    if (!sh) { sh = ps.insertSheet(PRIVATE_TAB); sh.getRange(1, 1, 1, HEADERS[PRIVATE_TAB].length).setValues([HEADERS[PRIVATE_TAB]]); }
    return sh;
  }
  let sh = ss.getSheetByName(name);
  if (!sh && HEADERS[name]) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, HEADERS[name].length).setNumberFormat('@').setValues([HEADERS[name]]); }
  if (!sh) throw new Error('‘' + name + '’ 탭이 없습니다.');
  return sh;
}

function setAdminKey() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('관리자 비밀번호 설정', '관리자 화면에서 저장할 때 쓸 비밀번호 (8자 이상 권장)', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const v = res.getResponseText().trim();
  if (v.length < 6) { ui.alert('6자 이상으로 정해주세요.'); return; }
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', v);
  ui.alert('설정 완료. 비밀번호는 관리자끼리만 공유하세요.');
}

/** GET: 상태 확인 + 보호자 앱이 쓰는 푸시 공개 설정(비밀 아님) */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'config') return out({ ok: true, push: pushPublicConfig() });
  if (e && e.parameter && e.parameter.action === 'notices') return out({ ok: true, notices: readNotices(40, true) });
  return out({ ok: true, service: 'fctp-admin' });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // 보호자 앱(비밀번호 없음): 알림 구독/해지만 허용
    if (req.action === 'subscribe' || req.action === 'unsubscribe') return out(subscribe(req, '보호자'));
    if (req.action === 'report') return out(report(req));
    if (req.action === 'reportStatus') return out(reportStatus(req));

    const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    if (!key) return out({ ok: false, error: '시트에서 [픽업 관리 → 관리자 비밀번호 설정]을 먼저 해주세요.' });
    if (req.key !== key) { Utilities.sleep(1500); return out({ ok: false, auth: false, error: '관리자 비밀번호가 맞지 않습니다.' }); }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const who = String(req.who || '').trim().slice(0, 30) || '(이름 없음)';
    if (req.action === 'read') {
      if (req.login) writeLog(who, [{ tab: '-', action: '로그인', target: '', detail: '' }]);
      return out({ ok: true, data: readAll(ss) });
    }
    if (req.action === 'log') return out({ ok: true, log: readLog(Number(req.limit) || 1000) });
    if (req.action === 'pushStats') return out({ ok: true, stats: pushStats() });
    if (req.action === 'push') return out(sendPush(req, who));
    if (req.action === 'adminSubscribe') return out(subscribe(req, '관리자'));
    if (req.action === 'requests') return out({ ok: true, requests: readRequests(Number(req.limit) || 300) });
    if (req.action === 'requestSet') return out(setRequests(req, who));
    if (req.action === 'notices') return out({ ok: true, notices: readNotices(Number(req.limit) || 100, false) });
    if (req.action === 'pushTest') return out(pushTest(req, who));

    if (req.action === 'save') {
      const changes = req.changes || [];
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return out({ ok: false, error: '다른 저장이 진행 중입니다. 잠시 후 다시 시도해주세요.' });
      try {
        // 1) 충돌 검사: 관리자 화면이 불러온 뒤 시트가 바뀌었으면 중단
        for (const ch of changes) {
          if (TABS.indexOf(ch.tab) < 0 && ch.tab !== PRIVATE_TAB) return out({ ok: false, error: '허용되지 않은 탭: ' + ch.tab });
          if (!same(readTab(ss, ch.tab), ch.base)) {
            return out({ ok: false, conflict: ch.tab, error: '‘' + ch.tab + '’ 탭이 그사이 다른 곳에서 수정되었습니다. 다시 불러온 뒤 수정해주세요.' });
          }
          const cur = readTab(ss, ch.tab)[0] || [];
          const head = (ch.rows && ch.rows[0]) || [];
          for (let i = 0; i < cur.length; i++) {
            if (String(head[i] || '').trim() !== String(cur[i]).trim()) return out({ ok: false, error: '‘' + ch.tab + '’ 탭의 제목 행이 다릅니다. 시트 1행을 확인해주세요.' });
          }
        }
        // 2) 저장 (저장 전 내용과 비교해 변경 기록 작성)
        let entries = [];
        changes.forEach(ch => { entries = entries.concat(diffTab(ch.tab, readTab(ss, ch.tab), norm(ch.rows))); });
        changes.forEach(ch => writeTab(ss, ch.tab, ch.rows));
        logSave(ss, changes);
        try { writeLog(who, entries); } catch (err) { /* 기록 실패가 저장을 막지 않게 */ }
        return out({ ok: true, data: readAll(ss) });
      } finally {
        lock.releaseLock();
      }
    }
    return out({ ok: false, error: '알 수 없는 요청' });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  }
}

function readAll(ss) {
  const data = {};
  TABS.forEach(t => data[t] = readTab(ss, t));
  data._private = !!privateSS();
  if (data._private) data[PRIVATE_TAB] = readTab(ss, PRIVATE_TAB);
  return data;
}

function readTab(ss, name) {
  return norm(sheetOf(ss, name).getDataRange().getDisplayValues());
}

/** 앞뒤 공백 제거, 뒤쪽 빈 열·빈 행 제거 */
function norm(v) {
  let rows = (v || []).map(r => r.map(c => String(c == null ? '' : c).trim()));
  const head = rows[0] || [];
  let w = head.length;
  while (w > 0 && head[w - 1] === '') w--;
  rows = rows.map(r => { const x = r.slice(0, w); while (x.length < w) x.push(''); return x; });
  while (rows.length > 1 && rows[rows.length - 1].every(c => c === '')) rows.pop();
  return rows;
}

function same(a, b) {
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b || []));
}

function writeTab(ss, name, rows) {
  const sh = sheetOf(ss, name);
  rows = norm(rows);
  const w = rows[0].length;
  const lastRow = Math.max(sh.getLastRow(), 1);
  const lastCol = Math.max(sh.getLastColumn(), w);
  // 제목 행(확장 열 포함)
  sh.getRange(1, 1, 1, w).setNumberFormat('@').setValues([rows[0]]);
  // 본문: 기존 내용 지우고 텍스트 서식으로 다시 쓰기
  if (lastRow > 1) sh.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  const body = rows.slice(1);
  if (body.length) sh.getRange(2, 1, body.length, w).setNumberFormat('@').setValues(body);
}

function logSave(ss, changes) {
  let sh = ss.getSheetByName(LOG_TAB);
  if (!sh) { sh = ss.insertSheet(LOG_TAB); sh.appendRow(['저장 시각', '탭', '행 수']); }
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  changes.forEach(ch => sh.appendRow([now, ch.tab, Math.max((ch.rows || []).length - 1, 0)]));
}

/* ===================== 변경 기록 ===================== */
function rowObjs(rows) {
  const head = rows[0] || [];
  return rows.slice(1).filter(r => r.some(c => c !== '')).map(r => { const o = {}; head.forEach((h, i) => { if (h) o[h] = r[i] || ''; }); return o; });
}
function keyOf(tab, o) {
  const ks = KEYS[tab] || [];
  const parts = ks.map(k => o[k] || '').filter(Boolean);
  return parts.length ? parts.join(' · ') : JSON.stringify(o).slice(0, 60);
}
function groupByKey(tab, list) {
  const m = {}, order = [];
  list.forEach(o => { let k = keyOf(tab, o), n = 2; while (m[k]) k = keyOf(tab, o) + ' #' + (n++); m[k] = o; order.push(k); });
  return { m: m, order: order };
}
function clip(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
/** 이전/이후 행 비교 → [{tab, action:추가|수정|삭제, target, detail}] */
function diffTab(tab, oldRows, newRows) {
  const priv = tab === PRIVATE_TAB;
  const A = groupByKey(tab, rowObjs(oldRows)), B = groupByKey(tab, rowObjs(newRows));
  const cols = (newRows[0] || oldRows[0] || []).filter(Boolean);
  const keyCols = KEYS[tab] || [];
  const summary = o => priv ? '항목: ' + cols.filter(c => o[c] && keyCols.indexOf(c) < 0).join(', ')
    : cols.filter(c => o[c] && keyCols.indexOf(c) < 0).map(c => c + ': ' + o[c]).join(', ');
  const out = [];
  B.order.forEach(k => {
    const n = B.m[k], o = A.m[k];
    if (!o) { out.push({ tab: tab, action: '추가', target: k, detail: clip(summary(n), 400) }); return; }
    const diffs = cols.filter(c => (o[c] || '') !== (n[c] || ''));
    if (diffs.length) out.push({ tab: tab, action: '수정', target: k,
      detail: clip(priv ? '바뀐 항목: ' + diffs.join(', ') : diffs.map(c => c + ': ' + (o[c] || '(빈칸)') + ' → ' + (n[c] || '(빈칸)')).join(' / '), 400) });
  });
  A.order.forEach(k => { if (!B.m[k]) out.push({ tab: tab, action: '삭제', target: k, detail: clip(summary(A.m[k]), 400) }); });
  if (out.length > 200) { const more = out.length - 199; out.length = 199; out.push({ tab: tab, action: '수정', target: '(외 ' + more + '건)', detail: '한 번에 바뀐 행이 많아 일부만 기록' }); }
  return out;
}
function writeLog(who, entries) {
  if (!entries || !entries.length) return;
  const sh = privTab(CHANGE_TAB);
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  const rows = entries.map(e => [now, who, e.tab, e.action, e.target, e.detail]);
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, 6).setNumberFormat('@').setValues(rows);
}
function readLog(limit) {
  const sh = privTab(CHANGE_TAB);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(limit, last - 1);
  return sh.getRange(last - n + 1, 1, n, 6).getDisplayValues().reverse();
}

/* ===================== 알림 발송 (Firebase Cloud Messaging) ===================== */
function setPushWebConfig() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('푸시 ① Firebase 웹 앱 설정',
    'Firebase 콘솔 → 프로젝트 설정 → 일반 → 내 앱(웹)의 firebaseConfig { ... } 부분을 통째로 붙여넣으세요.\n(공개해도 되는 값입니다)', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const t = res.getResponseText(), cfg = {};
  ['apiKey', 'authDomain', 'projectId', 'messagingSenderId', 'appId'].forEach(k => {
    const m = t.match(new RegExp(k + '\\s*:\\s*["\']([^"\']+)["\']')); if (m) cfg[k] = m[1];
  });
  if (!cfg.apiKey || !cfg.projectId || !cfg.messagingSenderId || !cfg.appId) { ui.alert('apiKey·projectId·messagingSenderId·appId를 찾지 못했습니다. firebaseConfig 부분을 다시 복사해 주세요.'); return; }
  PropertiesService.getScriptProperties().setProperty('PUSH_WEB', JSON.stringify(cfg));
  ui.alert('저장했습니다: 프로젝트 ' + cfg.projectId);
}
function setPushVapid() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('푸시 ② 웹 푸시 인증서 공개 키', 'Firebase → 프로젝트 설정 → 클라우드 메시징 → 웹 푸시 인증서 → 키 쌍의 긴 문자열(B로 시작)을 붙여넣으세요.', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const v = res.getResponseText().trim();
  if (!/^[A-Za-z0-9_\-]{60,}$/.test(v)) { ui.alert('형식이 맞지 않습니다. 공개 키 문자열만 붙여넣어 주세요.'); return; }
  PropertiesService.getScriptProperties().setProperty('PUSH_VAPID', v);
  ui.alert('저장했습니다.');
}
function setPushServiceAccount() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('푸시 ③ 서비스 계정 키 (비밀)', 'Firebase → 프로젝트 설정 → 서비스 계정 → 새 비공개 키 생성으로 받은 JSON 파일 내용을 통째로 붙여넣으세요.\n저장 후 내려받은 파일은 삭제하세요. 채팅·메일로 보내지 마세요.', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  let j;
  try { j = JSON.parse(res.getResponseText()); } catch (e) { ui.alert('JSON 형식이 아닙니다. 파일 내용 전체를 붙여넣어 주세요.'); return; }
  if (!j.client_email || !j.private_key || !j.project_id) { ui.alert('client_email·private_key·project_id가 없습니다. 서비스 계정 키 파일이 맞는지 확인해 주세요.'); return; }
  const p = PropertiesService.getScriptProperties();
  p.setProperty('FCM_EMAIL', j.client_email); p.setProperty('FCM_KEY', j.private_key); p.setProperty('FCM_PROJECT', j.project_id);
  CacheService.getScriptCache().remove('fcm_at');
  ui.alert('저장했습니다 (프로젝트 ' + j.project_id + '). 내려받은 JSON 파일은 지금 삭제하세요.');
}
/** 처음 한 번 편집기·메뉴에서 실행해 외부 요청(UrlFetchApp) 권한을 승인 */
function authorizePush() {
  let msg;
  try { UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true, payload: {} }); fcmAccessToken(); msg = '권한 승인 완료 · Firebase 인증도 정상입니다. 관리자 콘솔에서 테스트 알림을 다시 보내 보세요.'; }
  catch (e) { msg = '권한은 승인됐지만 Firebase 인증 확인 중 오류: ' + e.message; }
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}
function showPushStatus() {
  const s = pushStats();
  SpreadsheetApp.getUi().alert('웹 앱 설정: ' + (s.web ? 'O' : 'X') + '\n공개 키: ' + (s.vapid ? 'O' : 'X') + '\n서비스 계정: ' + (s.server ? 'O' : 'X') + '\n알림 받는 기기: ' + s.active + '대');
}
function pushPublicConfig() {
  const p = PropertiesService.getScriptProperties();
  const web = p.getProperty('PUSH_WEB'), vapid = p.getProperty('PUSH_VAPID');
  if (!web || !vapid || !p.getProperty('FCM_KEY')) return null;
  const c = JSON.parse(web); c.vapidKey = vapid; return c;
}
function subscribe(req, target) {
  const token = String(req.token || '');
  if (!/^[A-Za-z0-9_:\-]{20,4096}$/.test(token)) return { ok: false, error: '잘못된 토큰' };
  if (!pushPublicConfig()) return { ok: false, error: '알림이 아직 설정되지 않았습니다' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { ok: false, error: '잠시 후 다시 시도해 주세요' };
  try {
    const sh = privTab(SUBS_TAB);
    const last = sh.getLastRow();
    const toks = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => r[0]) : [];
    const i = toks.indexOf(token);
    const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    const dev = ['iOS', 'Android', 'PC'].indexOf(req.platform) >= 0 ? req.platform : '기타';
    const off = (req.action === 'unsubscribe' || req.unsubscribe === true);
    const tgt = target === '관리자' ? '관리자' : '보호자';
    // 같은 브라우저에서 보호자 앱·관리자 콘솔을 함께 쓰면 토큰이 같으므로 대상은 '보호자,관리자'처럼 합쳐 저장
    if (i >= 0) {
      const cur = sh.getRange(i + 2, 5, 1, 2).getValues()[0];
      let set = String(cur[0]) === '활성' ? String(cur[1] || '보호자').split(',').filter(Boolean) : [];
      set = set.filter(x => x !== tgt); if (!off) set.push(tgt);
      sh.getRange(i + 2, 3, 1, 4).setValues([[now, dev, set.length ? '활성' : '해지', set.length ? set.join(',') : tgt]]);
    } else if (!off) {
      if (toks.length > 5000) return { ok: false, error: '구독 수 한도' };
      sh.getRange(last + 1, 1, 1, 6).setNumberFormat('@').setValues([[token, now, now, dev, '활성', tgt]]);
    }
    return { ok: true, state: off ? '해지' : '활성' };
  } finally { lock.releaseLock(); }
}
function activeSubs(target) {
  const sh = privTab(SUBS_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 6).getValues().map((r, i) => ({ row: i + 2, token: r[0], dev: r[3], state: r[4], target: r[5] || '보호자' }))
    .filter(x => x.token && x.state === '활성' && (!target || String(x.target).split(',').indexOf(target) >= 0));
}
function pushStats() {
  const p = PropertiesService.getScriptProperties();
  const subs = activeSubs('보호자'), by = {};
  subs.forEach(s => by[s.dev] = (by[s.dev] || 0) + 1);
  let last = null; try { last = JSON.parse(p.getProperty('PUSH_LAST') || 'null'); } catch (e) {}
  return { web: !!p.getProperty('PUSH_WEB'), vapid: !!p.getProperty('PUSH_VAPID'), server: !!p.getProperty('FCM_KEY'), active: subs.length, byDevice: by, admins: activeSubs('관리자').length, last: last };
}
function b64url(v) { return Utilities.base64EncodeWebSafe(v).replace(/=+$/, ''); }
function fcmAccessToken() {
  const cache = CacheService.getScriptCache(), hit = cache.get('fcm_at');
  if (hit) return hit;
  const p = PropertiesService.getScriptProperties();
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: p.getProperty('FCM_EMAIL'), scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = b64url(Utilities.computeRsaSha256Signature(head + '.' + claim, p.getProperty('FCM_KEY')));
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true,
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + sig } });
  const j = JSON.parse(r.getContentText() || '{}');
  if (!j.access_token) throw new Error('Firebase 인증 실패: 서비스 계정 키를 확인하세요 (' + (j.error_description || j.error || r.getResponseCode()) + ')');
  cache.put('fcm_at', j.access_token, 3000);
  return j.access_token;
}
function sendPush(req, who) {
  const title = clip(String(req.title || '').trim(), 60), body = clip(String(req.body || '').trim(), 200);
  if (!title) return { ok: false, error: '제목을 입력하세요' };
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('FCM_KEY')) return { ok: false, error: '푸시 설정이 끝나지 않았습니다. 시트 메뉴 [픽업 관리 → 푸시 ①②③]을 먼저 해 주세요.' };
  const url = /^\?[\w=&%.-]*$|^\.\/[\w?=&%.-]*$/.test(req.url || '') ? req.url : './';
  const subs = activeSubs('보호자');
  if (!subs.length) return { ok: false, error: '알림을 받는 기기가 아직 없습니다' };
  const r = notify('보호자', subs, title, body, url, who);
  if (!r.sent && r.error) return { ok: false, error: '발송 실패: ' + r.error };
  writeLog(who, [{ tab: '알림', action: '발송', target: title, detail: clip(body + ' · ' + r.sent + '대 발송' + (r.failed ? ', 실패 ' + r.failed + (r.removed ? ' (해지 ' + r.removed + ')' : '') : ''), 400) }]);
  return { ok: true, sent: r.sent, failed: r.failed, removed: r.removed, error: r.error || '' };
}
/** 발송 + 알림기록 저장 + 마지막 결과 보관 */
function notify(target, subs, title, body, url, who) {
  let r;
  try { r = pushTo(subs, { title: title, body: body, url: url, tag: 'fctp-' + Date.now() }); }
  catch (e) { r = { sent: 0, failed: subs.length, removed: 0, error: String(e.message || e) }; }
  const res = subs.length ? (r.sent + '대 발송' + (r.failed ? ', 실패 ' + r.failed : '') + (r.error ? ' · ' + r.error : '')) : '받는 기기 없음';
  try {
    const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    const sh = privTab(NOTI_TAB);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 7).setNumberFormat('@').setValues([[now, target, clip(title, 60), clip(body, 200), url, who || '', clip(res, 300)]]);
    if (subs.length) PropertiesService.getScriptProperties().setProperty('PUSH_LAST', JSON.stringify({ at: now, target: target, sent: r.sent, failed: r.failed, error: clip(r.error || '', 300) }));
  } catch (e) {}
  return r;
}
function readNotices(limit, publicOnly) {
  const sh = privTab(NOTI_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(400, last - 1);
  let rows = sh.getRange(last - n + 1, 1, n, 7).getDisplayValues().reverse();
  if (publicOnly) rows = rows.filter(r => r[1] === '보호자').map(r => [r[0], r[2], r[3], r[4]]);
  return rows.slice(0, limit);
}
/** 관리자 기기로 테스트 발송 (원인 확인용 상세 결과) */
function pushTest(req, who) {
  const subs = activeSubs('관리자');
  if (TOKEN_RE.test(String(req.token || '')) && !subs.some(s => s.token === req.token)) subs.push({ token: req.token, row: 0 });
  if (!subs.length) return { ok: false, error: '알림을 켠 관리자 기기가 없습니다. [보호자 요청 → 이 기기로 요청 알림 받기]를 먼저 켜 주세요.' };
  const r = notify('관리자', subs, '테스트 알림', '태풍FC 알림이 정상적으로 도착했습니다. (' + (who || '') + ')', 'admin.html#push', who);
  return { ok: true, sent: r.sent, failed: r.failed, removed: r.removed, error: r.error || '', devices: subs.length };
}
/** 토큰 목록에 data 메시지 발송 (서비스 워커가 알림을 그림) */
function pushTo(subs, data) {
  const p = PropertiesService.getScriptProperties();
  if (!subs.length || !p.getProperty('FCM_KEY')) return { sent: 0, failed: 0, removed: 0 };
  const at = fcmAccessToken(), project = p.getProperty('FCM_PROJECT');
  let sent = 0, failed = 0, error = '';
  const dead = [];
  for (let i = 0; i < subs.length; i += 100) {
    const chunk = subs.slice(i, i + 100);
    const res = UrlFetchApp.fetchAll(chunk.map(s => ({
      url: 'https://fcm.googleapis.com/v1/projects/' + project + '/messages:send', method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + at }, muteHttpExceptions: true,
      payload: JSON.stringify({ message: { token: s.token, data: data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } })
    })));
    res.forEach((r, k) => {
      const code = r.getResponseCode();
      if (code === 200) sent++;
      else {
        failed++; const txt = r.getContentText();
        if (!error) { let m = ''; try { const j = JSON.parse(txt); m = (j.error && (j.error.status + ' ' + j.error.message)) || ''; } catch (e) {} error = 'FCM ' + code + ' ' + clip(m || txt, 200); }
        if ((code === 404 || /UNREGISTERED|registration-token-not-registered/.test(txt)) && chunk[k].row) dead.push(chunk[k].row);
      }
    });
  }
  if (dead.length) { const sh = privTab(SUBS_TAB); dead.forEach(row => sh.getRange(row, 5).setValue('해지')); }
  return { sent: sent, failed: failed, removed: dead.length, error: error };
}

/* ===================== 보호자 요청 ===================== */
function report(req) {
  const kid = String(req.kid || '').trim(), type = String(req.type || '').trim();
  const date = String(req.date || '').trim(), sender = clip(String(req.sender || '').trim(), 20), last4 = String(req.last4 || '').trim();
  if (REQ_TYPES.indexOf(type) < 0) return { ok: false, error: '요청 종류를 골라 주세요' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: '날짜를 골라 주세요' };
  const d = new Date(date + 'T00:00:00+09:00'), now = new Date();
  if (isNaN(d) || d < new Date(now.getTime() - 2 * 864e5) || d > new Date(now.getTime() + 90 * 864e5)) return { ok: false, error: '오늘부터 90일 안의 날짜만 보낼 수 있습니다' };
  if (!sender) return { ok: false, error: '보내는 분(예: 어머니)을 입력해 주세요' };
  if (!/^\d{4}$/.test(last4)) return { ok: false, error: '연락처 끝 4자리를 입력해 주세요' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const names = rowObjs(readTab(ss, '명단')).map(o => o['이름']);
  if (names.indexOf(kid) < 0) return { ok: false, error: '명단에 없는 이름입니다' };
  const cache = CacheService.getScriptCache(), dk = 'rq_' + Utilities.base64EncodeWebSafe(kid + type + date + (req.event || ''));
  if (cache.get(dk)) return { ok: false, error: '같은 요청을 방금 보냈습니다. 잠시 후 확인해 주세요.' };
  const day = 'rq_day_' + Utilities.formatDate(now, 'Asia/Seoul', 'yyyyMMdd'), cnt = Number(cache.get(day) || 0);
  if (cnt > 300) return { ok: false, error: '오늘 요청이 너무 많습니다. 감독님께 직접 연락해 주세요.' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { ok: false, error: '잠시 후 다시 시도해 주세요' };
  let id;
  try {
    const sh = privTab(REQ_TAB);
    id = 'R' + Utilities.formatDate(now, 'Asia/Seoul', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
    const at = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    sh.getRange(sh.getLastRow() + 1, 1, 1, 14).setNumberFormat('@').setValues([[id, at, '대기', kid, date, type,
      clip(String(req.session || ''), 20), clip(String(req.event || ''), 60), clip(String(req.memo || '').trim(), 200), sender, last4, '', '', TOKEN_RE.test(String(req.token || '')) ? String(req.token) : '']]);
  } finally { lock.releaseLock(); }
  cache.put(dk, '1', 120); cache.put(day, String(cnt + 1), 21600);
  try {
    const md = date.slice(5).replace('-', '/');
    notify('관리자', activeSubs('관리자'), '보호자 요청 · ' + kid + ' ' + type, md + (req.session ? ' ' + req.session : '') + (req.event ? ' · ' + req.event : '') + (req.memo ? ' · ' + clip(req.memo, 60) : '') + ' (' + sender + ')',
      'admin.html#requests', sender);
  } catch (e) { /* 알림 실패해도 접수는 유지 */ }
  return { ok: true, id: id };
}
function reportStatus(req) {
  const ids = (req.ids || []).slice(0, 30).map(String);
  const sh = privTab(REQ_TAB), last = sh.getLastRow(), out = {};
  if (last < 2 || !ids.length) return { ok: true, status: out };
  sh.getRange(2, 1, last - 1, 13).getDisplayValues().forEach(r => { if (ids.indexOf(String(r[0])) >= 0) out[r[0]] = { state: r[2], at: r[12] }; });
  return { ok: true, status: out };
}
function readRequests(limit) {
  const sh = privTab(REQ_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(limit, last - 1);
  return sh.getRange(last - n + 1, 1, n, 13).getDisplayValues().reverse();  // 알림토큰(14열)은 내보내지 않음
}
function setRequests(req, who) {
  const items = (req.items || []).slice(0, 100), states = ['대기', '반영', '확인', '보류'];
  const sh = privTab(REQ_TAB), last = sh.getLastRow();
  if (last < 2) return { ok: true };
  const ids = sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0]));
  const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  const logs = [];
  let pushed = 0;
  items.forEach(it => {
    const i = ids.indexOf(String(it.id)); if (i < 0 || states.indexOf(it.state) < 0) return;
    const row = sh.getRange(i + 2, 1, 1, 14).getDisplayValues()[0];
    const before = row[2];
    sh.getRange(i + 2, 3).setValue(it.state); sh.getRange(i + 2, 12, 1, 2).setValues([[who, now]]);
    logs.push({ tab: '보호자요청', action: it.state, target: row[3] + ' · ' + row[5], detail: row[4] + (row[8] ? ' · ' + row[8] : '') });
    // 보낸 보호자에게 '감독님이 확인했습니다' 알림 (알림을 켠 기기만)
    if ((it.state === '반영' || it.state === '확인') && before === '대기' && TOKEN_RE.test(row[13] || '')) {
      const md = String(row[4]).slice(5).replace('-', '/');
      const r = notify('개인', [{ token: row[13], row: 0 }], '감독님이 확인했습니다', row[3] + ' ' + md + ' ' + row[5] + ' 요청이 ' + (it.state === '반영' ? '반영됐어요.' : '확인됐어요.'), './?notice=1', who);
      pushed += r.sent;
    }
  });
  writeLog(who, logs);
  return { ok: true, pushed: pushed };
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
