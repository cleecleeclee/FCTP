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
 * 코드 수정 후 반영: 배포 → 배포 관리 → (연필) 편집 → 버전: 새 버전 → 배포  (URL은 그대로 유지)
 */

const TABS = ['정류장', '노선', '명단', '변경', '일정'];
const PRIVATE_TAB = '회원정보';
const LOG_TAB = '_저장기록';
const HEADERS = {
  '일정': ['날짜', '종료일', '유형', '제목', '시작', '종료', '장소', '대상', '집합', '준비물', '참가', '메모'],
  '회원정보': ['이름', '반', '생년', '보호자', '연락처', '회비', '유니폼', '메모']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('픽업 관리')
    .addItem('관리자 비밀번호 설정', 'setAdminKey')
    .addItem('회원 개인정보 시트 만들기 (비공개)', 'createPrivateSheet')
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

function doGet() {
  return out({ ok: true, service: 'fctp-admin' });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const key = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    if (!key) return out({ ok: false, error: '시트에서 [픽업 관리 → 관리자 비밀번호 설정]을 먼저 해주세요.' });
    if (req.key !== key) { Utilities.sleep(1500); return out({ ok: false, auth: false, error: '관리자 비밀번호가 맞지 않습니다.' }); }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (req.action === 'read') return out({ ok: true, data: readAll(ss) });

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
        // 2) 저장
        changes.forEach(ch => writeTab(ss, ch.tab, ch.rows));
        logSave(ss, changes);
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

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
