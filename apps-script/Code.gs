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
 * 보호자 계정(#업데이트 2차): 아이 이름 + 관계 + 휴대폰 끝 4자리 + PIN 4자리로 가입, 아이 이름 + PIN으로 로그인.
 *   PIN을 아이 기준 5번 틀리면 10분, 하루 20번 틀리면 6시간 잠깁니다 (가입 중 PIN 겹침도 같이 셈).
 *   비공개 시트에 '보호자계정'·'가입정보'·'프로필사진'·'알림확인' 탭이 자동으로 생깁니다 (기존 탭 제목 행은 그대로).
 *   사진은 휴대폰에서 작게 줄여 '프로필사진' 탭 칸에 저장 → 시트 소유권만 넘기면 함께 이관됩니다.
 * 시스템 자동알림: 관리자 콘솔 [시스템 자동알림]에서 항목별로 켜고 끕니다 (요청 접수·처리 완료·재알림·가입 승인 요청·가입 승인·픽업 10분 전).
 *   픽업 10분 전: 켜면 5분마다 그날 탑승(명단+노선+변경)을 계산해 탑승 10분 전 보호자에게 알림 (회원 로그인 또는 앱에서 아이를 고른 기기).
 * 대상 지정 발송: 관리자 콘솔 [알림 발송 → 발송 대상]에서 반·수업 요일·시간으로 고르면 그 아이들의 보호자에게만 보냅니다.
 *   받는 기기 = 회원 로그인한 보호자의 알림 기기 + 앱에서 그 아이를 고르고 알림을 켠 기기('구독아이' 탭).
 *   보호자 요청 재알림: 관리자 콘솔 [보호자 요청]에서 켜면 15분마다 확인 안 된 요청을 관리자에게 다시 알립니다.
 *
 * 앱 설치·방문 기록: 보호자 앱이 열릴 때 익명 기기ID로 '방문기기'·'방문일별' 탭에 기록 (이름·전화·IP 없음). 관리자 콘솔 대시보드에 표시.
 * 경기 공지: 관리자 콘솔 [공지사항 → 경기 공지 쓰기] 양식은 '공지양식' 탭에 저장해 다시 불러 씁니다. '대기' 상태 글은 보호자에게 안 보입니다.
 *   참가비 계좌 등 기본값은 스크립트 속성(NOTICE_CFG)에만 저장합니다.
 *   참여/불참 회신: 공지 대상 아이의 '승인'된 회원 보호자만 로그인 토큰으로 회신합니다 ('공지회신' 탭, 아이당 1줄·마지막 회신 기준).
 *   마감 = 양식의 회신 마감일, 없으면 경기 날짜까지. 게시판 자체는 전체 공개 그대로입니다.
 *   첨부파일: 공지당 5개까지 구글 드라이브 '태풍FC 공지 첨부' 폴더에 나눠 올리고(용량·형식 제한 없음, 드라이브 저장 공간 안에서),
 *   '링크가 있는 모든 사용자 보기'로 공유해 보호자 앱 공지에서 열 수 있게 합니다. 처음 한 번 시트 메뉴 [공지 첨부파일·자동 알림 권한 허용]이 필요합니다.
 * 공지 읽음: 보호자 앱에서 공지를 펼치면 '공지읽음' 탭에 기록. 회원 로그인한 기기는 누가 읽었는지, 나머지는 기기 수로 보여 줍니다.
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
  '알림기록': ['시각', '대상', '제목', '내용', '링크', '보낸 사람', '결과'],
  '보호자계정': ['계정ID', '가입 시각', '상태', '아이', '보호자', '휴대폰 끝4', 'PIN', '토큰', '마지막 로그인', '알림토큰', '동의', '승인자', '승인 시각'],
  '가입정보': ['계정ID', '아이', '생년월일', '학년', '연락처', '주소', '유니폼 사이즈', '키', '몸무게', '희망 수업', '수정 시각', '반영', '나이'],
  '프로필사진': ['계정ID', '아이', '사진', '등록 시각'],
  '알림확인': ['알림ID', '계정ID', '아이', '확인 시각'],
  '구독아이': ['토큰', '아이', '갱신 시각'],
  '알림대상': ['알림ID', '대상', '아이 목록', '시각'],
  '공지사항': ['번호', '작성 시각', '제목', '내용', '고정', '게시 시작', '게시 종료', '작성자', '상태', '수정 시각'],
  '방문기기': ['기기ID', '첫 방문', '마지막 방문', '방문 수', '설치', '기기', '알림', '계정ID', '아이'],
  '방문일별': ['날짜', '방문 기기', '방문 수', '설치 앱 방문 기기'],
  '공지읽음': ['공지번호', '기기ID', '계정ID', '아이', '읽은 시각'],
  '공지양식': ['공지번호', '종류', '양식', '대상', '아이 목록', '일정 키', '수정 시각'],
  '공지회신': ['공지번호', '아이', '회신', '메모', '계정ID', '보호자', '회신 시각'],
  '공지첨부': ['공지번호', '파일ID', '이름', '크기', '형식', '올린 시각']
};
const FORM_TAB = '공지양식', REPLY_TAB = '공지회신', REPLIES = ['참여', '불참'], FILE_TAB = '공지첨부', FILE_ID_RE = /^[\w-]{10,200}$/;
const DEV_TAB = '방문기기', DAY_TAB = '방문일별', BREAD_TAB = '공지읽음';
const DEV_RE = /^D[0-9a-f]{20,32}$/;
const ACCT_TAB = '보호자계정', PROF_TAB = '가입정보', PHOTO_TAB = '프로필사진', READ_TAB = '알림확인';
const NOTI_TAB = '알림기록', SUBKID_TAB = '구독아이', TGT_TAB = '알림대상', BOARD_TAB = '공지사항';
const BOARD_ADMIN = ['boardList', 'boardSave', 'boardDel', 'boardRemind', 'noticeCfg', 'fileStart', 'fileChunk'];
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
    .addItem('공지 첨부파일·자동 알림 권한 허용', 'authorizeDrive')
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
  if (e && e.parameter && e.parameter.action === 'board') { try { return out({ ok: true, posts: boardPosts(false) }); } catch (x) { return out({ ok: false, error: String(x.message || x) }); } }
  return out({ ok: true, service: 'fctp-admin' });
}

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    // 보호자 앱(비밀번호 없음): 알림 구독/해지만 허용
    if (req.action === 'subscribe' || req.action === 'unsubscribe') return out(subscribe(req, '보호자'));
    if (req.action === 'subKid') return out(subKid(req));
    if (req.action === 'report') return out(report(req));
    if (req.action === 'reportStatus') return out(reportStatus(req));
    if (req.action === 'visit') return out(visit(req));
    if (req.action === 'boardRead') return out(boardRead(req));
    // 보호자 계정 (가입코드·PIN·로그인 토큰으로 확인)
    if (ACCT_PUBLIC.indexOf(req.action) >= 0) return out(acctPublic(req));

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
    if (req.action === 'visitStats') return out({ ok: true, stats: visitStats() });
    if (req.action === 'push') return out(sendPush(req, who));
    if (req.action === 'adminSubscribe') return out(subscribe(req, '관리자'));
    if (req.action === 'requests') return out({ ok: true, requests: readRequests(Number(req.limit) || 300) });
    if (req.action === 'requestSet') return out(setRequests(req, who));
    if (req.action === 'notices') return out({ ok: true, notices: readNotices(Number(req.limit) || 100, false) });
    if (req.action === 'pushTest') return out(pushTest(req, who));
    if (ACCT_ADMIN.indexOf(req.action) >= 0) return out(acctAdmin(req, who));
    if (BOARD_ADMIN.indexOf(req.action) >= 0) return out(boardAdmin(req, who));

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
/* ===================== 공지 첨부파일 (구글 드라이브, 나눠 올리기) ===================== */
function attachDir() {
  const P = PropertiesService.getScriptProperties(), id = P.getProperty('ATTACH_DIR');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* 지워졌으면 새로 */ } }
  const f = DriveApp.createFolder('태풍FC 공지 첨부'); P.setProperty('ATTACH_DIR', f.getId()); return f;
}
function authorizeDrive() {
  // 빠진 권한(드라이브·트리거·외부 요청 등)이 있으면 실행을 멈추고 구글 승인 창을 다시 띄운다.
  if (typeof ScriptApp.requireAllScopes === 'function') ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  const done = [], fail = [];
  try { const f = attachDir(); done.push('첨부파일 저장 폴더: 드라이브 \'' + f.getName() + '\''); } catch (e) { fail.push('드라이브: ' + e.message); }
  try { ScriptApp.getProjectTriggers(); done.push('자동 알림(트리거) 켜기 가능'); } catch (e) { fail.push('트리거: ' + e.message); }
  const msg = fail.length
    ? '아직 허용되지 않은 권한이 있습니다.\n\n' + fail.join('\n') + '\n\nApps Script 편집기에서 authorizeDrive 함수를 직접 [실행]하고, 승인 창에서 \'모두 선택\'에 체크해 주세요.'
    : '권한 승인 완료\n\n· ' + done.join('\n· ');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}
function fileStart(req, who) {
  const name = clip(String(req.name || '').replace(/[\\/\r\n]/g, ' ').trim(), 120) || '첨부파일', size = Math.floor(Number(req.size) || 0), type = clip(String(req.type || ''), 100) || 'application/octet-stream';
  if (size <= 0) return { ok: false, error: '빈 파일은 올릴 수 없습니다' };
  const dir = attachDir();
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(size) },
    payload: JSON.stringify({ name: name, parents: [dir.getId()] }) });
  const h = r.getAllHeaders(), loc = h.Location || h.location;
  if (r.getResponseCode() !== 200 || !loc) return { ok: false, error: '업로드를 시작하지 못했습니다 (' + r.getResponseCode() + '). 시트 메뉴 [공지 첨부파일·자동 알림 권한 허용]을 먼저 해 주세요.' };
  const sid = Utilities.getUuid(); CacheService.getScriptCache().put('up_' + sid, JSON.stringify({ loc: loc, size: size, name: name, type: type }), 21600);
  return { ok: true, sid: sid };
}
function fileChunk(req, who) {
  const c = CacheService.getScriptCache(), raw = c.get('up_' + String(req.sid || ''));
  if (!raw) return { ok: false, error: '업로드가 만료됐습니다. 다시 올려 주세요.' };
  const u = JSON.parse(raw), off = Math.floor(Number(req.offset) || 0), bytes = Utilities.base64Decode(String(req.data || ''));
  if (!bytes.length || off < 0 || off + bytes.length > u.size) return { ok: false, error: '조각 정보가 맞지 않습니다' };
  const r = UrlFetchApp.fetch(u.loc, { method: 'put', payload: bytes, contentType: u.type, muteHttpExceptions: true,
    headers: { 'Content-Range': 'bytes ' + off + '-' + (off + bytes.length - 1) + '/' + u.size } });
  const code = r.getResponseCode();
  if (code === 308) return { ok: true, done: false, next: off + bytes.length };
  if (code !== 200 && code !== 201) return { ok: false, error: '업로드 실패 (' + code + ')' };
  const id = JSON.parse(r.getContentText() || '{}').id; c.remove('up_' + req.sid);
  try { DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { return { ok: false, error: '파일 공유 설정 실패: ' + e.message }; }
  writeLog(who, [{ tab: '공지사항', action: '첨부 올림', target: u.name, detail: Math.round(u.size / 1024) + 'KB' }]);
  return { ok: true, done: true, file: { id: id, name: u.name, size: u.size, type: u.type } };
}
/** 공지의 첨부 목록을 통째로 바꿈 (최대 5개) */
function saveFiles(no, files) {
  const list = (files || []).filter(f => f && FILE_ID_RE.test(String(f.id || ''))).slice(0, 5);
  const t = tabRows(FILE_TAB), spots = t.list.filter(r => r.v[0] === String(no) || !r.v[0]).map(r => r.row);  // 이 공지의 줄·빈 줄을 다시 씀
  const keep = list.map(f => String(f.id)), gone = t.list.filter(r => r.v[0] === String(no) && keep.indexOf(r.v[1]) < 0).map(r => r.v[1]);
  const rows = list.map(f => [String(no), String(f.id), clip(String(f.name || '첨부파일'), 120), String(Math.floor(Number(f.size) || 0)), clip(String(f.type || ''), 100), nowStr()]);
  let next = t.sh.getLastRow() + 1;
  rows.forEach(v => t.sh.getRange(spots.length ? spots.shift() : next++, 1, 1, 6).setNumberFormat('@').setValues([v]));
  t.list.filter(r => r.v[0] === String(no) && spots.indexOf(r.row) >= 0).forEach(r => t.sh.getRange(r.row, 1, 1, 6).clearContent());
  trashFiles(no, gone);
}
/** 공지에서 뺀 첨부를 드라이브 휴지통으로 (다른 공지·양식이 같은 파일을 쓰면 남김. 휴지통에서 30일 안에 되살릴 수 있음) */
function trashFiles(no, ids) {
  if (!ids || !ids.length) return;
  try {
    const dead = new Set(tabRows(BOARD_TAB).list.filter(r => r.v[8] === '삭제').map(r => r.v[0])), other = r => r.v[0] && r.v[0] !== String(no) && !dead.has(r.v[0]);
    const used = new Set(tabRows(FILE_TAB).list.filter(other).map(r => r.v[1])), forms = tabRows(FORM_TAB).list.filter(other).map(r => r.v[2]).join('\n');
    ids.filter(id => FILE_ID_RE.test(id) && !used.has(id) && forms.indexOf(id) < 0).forEach(id => { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} });
  } catch (e) { /* 정리 실패해도 저장은 유지 */ }
}
function boardFiles() {
  const out = {}; tabRows(FILE_TAB).list.filter(r => r.v[0]).forEach(r => { (out[r.v[0]] = out[r.v[0]] || []).push({ name: r.v[2], size: +r.v[3] || 0, url: 'https://drive.google.com/file/d/' + r.v[1] + '/view' }); });
  return out;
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
  let subs = activeSubs('보호자'), target = '보호자', kids = null;
  if (Array.isArray(req.kids)) {
    kids = req.kids.map(k => clip(String(k || '').trim(), 20)).filter(Boolean).slice(0, 300);
    if (!kids.length) return { ok: false, error: '대상 아이가 없습니다' };
    subs = targetSubs(kids, subs);
    target = '보호자:' + clip(String(req.label || '선택').replace(/[\r\n]/g, ' '), 40);
  }
  if (!subs.length) return { ok: false, error: kids ? '대상 아이의 보호자 중 알림을 켠 기기가 없습니다 (회원 로그인 또는 앱에서 아이를 고르고 알림 켜기 필요)' : '알림을 받는 기기가 아직 없습니다' };
  const r = notify(target, subs, title, body, url, who);
  if (kids) try { const t = privTab(TGT_TAB); t.getRange(t.getLastRow() + 1, 1, 1, 4).setNumberFormat('@').setValues([[r.id || '', target.slice(4), kids.join(','), nowStr()]]); } catch (e) {}
  if (!r.sent && r.error) return { ok: false, error: '발송 실패: ' + r.error };
  writeLog(who, [{ tab: '알림', action: '발송', target: title, detail: clip((kids ? '[' + target.slice(4) + ' ' + kids.length + '명] ' : '') + body + ' · ' + r.sent + '대 발송' + (r.failed ? ', 실패 ' + r.failed + (r.removed ? ' (해지 ' + r.removed + ')' : '') : ''), 400) }]);
  return { ok: true, sent: r.sent, failed: r.failed, removed: r.removed, error: r.error || '', devices: subs.length, kids: kids ? kids.length : undefined };
}
/** 대상 아이 → 받을 기기: 승인된 보호자 계정의 알림토큰 + 앱에서 그 아이를 고르고 알림을 켠 기기 */
function targetSubs(kids, active) {
  const ks = new Set(kids), on = new Set(active.map(x => x.token)), out = [], seen = new Set();
  const add = tk => { if (tk && TOKEN_RE.test(tk) && !seen.has(tk)) { seen.add(tk); out.push({ token: tk, row: 0 }); } };
  tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인' && ks.has(r.v[3])).forEach(r => add(r.v[9]));
  tabRows(SUBKID_TAB).list.filter(r => ks.has(r.v[1]) && on.has(r.v[0])).forEach(r => add(r.v[0]));
  return out;
}
/** 앱에서 고른 아이를 알림 기기에 연결 (대상 지정 발송용). 알림을 켠 기기만 */
function subKid(req) {
  const token = String(req.token || ''), kid = clip(String(req.kid || '').trim(), 20);
  if (!TOKEN_RE.test(token)) return { ok: false, error: '잘못된 토큰' };
  if (!activeSubs('보호자').some(x => x.token === token)) return { ok: false, error: '알림을 켠 기기가 아닙니다' };
  if (kid && rowObjs(readTab(SpreadsheetApp.getActiveSpreadsheet(), '명단')).map(o => o['이름']).indexOf(kid) < 0) return { ok: false, error: '명단에 없는 이름' };
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) return { ok: false, error: '잠시 후 다시 시도해 주세요' };
  try {
    const t = tabRows(SUBKID_TAB), x = t.list.find(r => r.v[0] === token);
    if (x) t.sh.getRange(x.row, 2, 1, 2).setValues([[kid, nowStr()]]);
    else if (kid) { if (t.list.length > 5000) return { ok: false, error: '한도' }; t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, 3).setNumberFormat('@').setValues([[token, kid, nowStr()]]); }
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/** 알림ID → 대상 아이 목록 (대상 지정 발송만) */
function noticeTargets() { const m = {}; tabRows(TGT_TAB).list.forEach(r => { if (r.v[0]) m[r.v[0]] = { label: r.v[1], kids: String(r.v[2]).split(',').filter(Boolean) }; }); return m; }
/** 발송 + 알림기록 저장 + 마지막 결과 보관 */
function notify(target, subs, title, body, url, who) {
  let r;
  try { r = pushTo(subs, { title: title, body: body, url: url, tag: 'fctp-' + Date.now() }); }
  catch (e) { r = { sent: 0, failed: subs.length, removed: 0, error: String(e.message || e) }; }
  const res = subs.length ? (r.sent + '대 발송' + (r.failed ? ', 실패 ' + r.failed : '') + (r.error ? ' · ' + r.error : '')) : '받는 기기 없음';
  try {
    const now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    const sh = privTab(NOTI_TAB);
    const row = [now, target, clip(title, 60), clip(body, 200), url, who || '', clip(res, 300)];
    sh.getRange(sh.getLastRow() + 1, 1, 1, 7).setNumberFormat('@').setValues([row]);
    r.id = noticeId(row);
    if (subs.length) PropertiesService.getScriptProperties().setProperty('PUSH_LAST', JSON.stringify({ at: now, target: target, sent: r.sent, failed: r.failed, error: clip(r.error || '', 300) }));
  } catch (e) {}
  return r;
}
function readNotices(limit, publicOnly) {
  const sh = privTab(NOTI_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(400, last - 1);
  let rows = sh.getRange(last - n + 1, 1, n, 7).getDisplayValues().reverse().map(r => r.concat([noticeId(r)]));
  if (publicOnly) rows = rows.filter(r => r[1] === '보호자').map(r => [r[0], r[2], r[3], r[4], r[7]]);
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
  const cache = CacheService.getScriptCache(), fk = 'rqf_' + Utilities.base64EncodeWebSafe(kid);
  if (Number(cache.get(fk) || 0) >= 5) return { ok: false, error: '연락처를 여러 번 잘못 입력했어요. 10분 뒤에 다시 보내거나 감독님께 직접 연락해 주세요.' };
  const chk = reqCheck(kid, last4, req.acct);
  if (chk === 'bad') { cache.put(fk, String(Number(cache.get(fk) || 0) + 1), 600); return { ok: false, error: '연락처 끝 4자리가 등록된 번호와 맞지 않아요. 회원 로그인 후 보내거나 감독님께 직접 연락해 주세요.' }; }
  const who4 = chk === 'ok' ? sender : clip(sender, 14) + ' (미확인)';
  const dk = 'rq_' + Utilities.base64EncodeWebSafe(kid + type + date + (req.event || ''));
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
      clip(String(req.session || ''), 20), clip(String(req.event || ''), 60), clip(String(req.memo || '').trim(), 200), who4, last4, '', '', TOKEN_RE.test(String(req.token || '')) ? String(req.token) : '']]);
  } finally { lock.releaseLock(); }
  cache.put(dk, '1', 120); cache.put(day, String(cnt + 1), 21600);
  if (autoOn('req_new')) try {
    const md = date.slice(5).replace('-', '/');
    notify('관리자', activeSubs('관리자'), '보호자 요청 · ' + kid + ' ' + type, md + (req.session ? ' ' + req.session : '') + (req.event ? ' · ' + req.event : '') + (req.memo ? ' · ' + clip(req.memo, 60) : '') + ' (' + sender + ')',
      'admin.html#requests', sender);
  } catch (e) { /* 알림 실패해도 접수는 유지 */ }
  return { ok: true, id: id };
}
/** 보호자 요청 본인 확인: 'ok' 확인됨 · 'bad' 등록 번호와 다름 · 'none' 대조할 번호 없음(접수하되 '미확인' 표시) */
function reqCheck(kid, last4, acctToken) {
  try { const a = acctToken ? acctByToken(acctToken) : null; if (a && a.v[2] === '승인' && a.v[3] === kid) return 'ok'; } catch (e) {}
  const mine = tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인' && r.v[3] === kid);
  if (mine.some(r => r.v[5] === last4)) return 'ok';
  const nums = mine.map(r => r.v[5]);
  try {
    const ps = privateSS(), sh = ps && ps.getSheetByName(PRIVATE_TAB);
    const o = sh ? rowObjs(norm(sh.getDataRange().getDisplayValues())).find(r => r['이름'] === kid) : null;
    if (o) Object.keys(o).filter(k => /연락처|보호자/.test(k)).forEach(k => (String(o[k]).match(/\d[\d\- ]{6,}\d/g) || []).forEach(n => nums.push(digits(n).slice(-4))));
  } catch (e) {}
  if (!nums.length) return 'none';
  return nums.indexOf(last4) >= 0 ? 'ok' : 'bad';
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
    if ((it.state === '반영' || it.state === '확인') && (before === '대기' || before === '보류') && TOKEN_RE.test(row[13] || '') && autoOn('req_done')) {
      const md = String(row[4]).slice(5).replace('-', '/');
      const r = notify('개인', [{ token: row[13], row: 0 }], '감독님이 확인했습니다', row[3] + ' ' + md + ' ' + row[5] + ' 요청이 ' + (it.state === '반영' ? '반영됐어요.' : '확인됐어요.'), './?notice=1', who);
      pushed += r.sent;
    }
  });
  writeLog(who, logs);
  return { ok: true, pushed: pushed };
}

/* ===================== 보호자 계정 (#업데이트 2차) ===================== */
const ACCT_PUBLIC = ['signup', 'login', 'me', 'profileSave', 'ack', 'acctToken', 'logout', 'boardAsk', 'boardReply'];
const ACCT_ADMIN = ['accounts', 'acctSet', 'acctPhoto', 'joinCode', 'reads', 'remind', 'reqRemind', 'autoGet', 'autoSet'];
/** 시스템 자동알림: 키 → 알림기록 제목으로 최근 발송 찾기. 끈 항목은 ScriptProperties AUTO_OFF에 보관 (req_remind는 시간 트리거로 켜고 끔) */
const AUTO_KEYS = { req_new: /^보호자 요청 · /, req_done: /^감독님이 확인했습니다/, req_remind: /^확인 안 한 보호자 요청/, acct_wait: /^보호자 가입 승인 요청/, acct_ok: /^가입이 승인됐어요/, pick_soon: /^\[픽업 10분 전\]/ };
function autoOff() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('AUTO_OFF') || '[]'); } catch (e) { return []; } }
function autoOn(k) { return autoOff().indexOf(k) < 0; }
const CONSENT_VER = 'v1';
function hex(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function sha(s) { return hex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function noticeId(r) { return 'N' + hex(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, r[0] + '|' + r[2] + '|' + r[3], Utilities.Charset.UTF_8)).slice(0, 12); }
function nowStr() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
/** 탭 전체를 [{row, v:[...]}] 로 */
function tabRows(name) {
  const sh = privTab(name), last = sh.getLastRow(), w = PRIV_HEADERS[name].length;
  if (last < 2) return { sh: sh, list: [] };
  return { sh: sh, list: sh.getRange(2, 1, last - 1, w).getDisplayValues().map((v, i) => ({ row: i + 2, v: v })) };
}
function acctByToken(token) {
  token = String(token || ''); if (token.length < 30) return null;
  const h = sha(token), t = tabRows(ACCT_TAB);
  const a = t.list.find(x => String(x.v[7]).split(',').indexOf(h) >= 0);
  return a ? { row: a.row, v: a.v, sh: t.sh } : null;
}
function acctOut(a) { return { id: a.v[0], state: a.v[2], kid: a.v[3], parent: a.v[4], last4: a.v[5], joined: a.v[1], consent: a.v[10] }; }
function digits(s) { return String(s || '').replace(/\D/g, ''); }
/** 회원정보(비공개)에 적힌 연락처 끝 4자리가 맞으면 자동 승인 */
function phoneMatches(kid, last4) {
  try {
    const ps = privateSS(); if (!ps) return false;
    const sh = ps.getSheetByName(PRIVATE_TAB); if (!sh) return false;
    const rows = rowObjs(norm(sh.getDataRange().getDisplayValues()));
    const o = rows.find(r => r['이름'] === kid); if (!o) return false;
    return Object.keys(o).filter(k => /연락처|보호자/.test(k)).some(k => (String(o[k]).match(/\d[\d\- ]{6,}\d/g) || []).some(n => digits(n).slice(-4) === last4));
  } catch (e) { return false; }
}
function cleanProfile(p) {
  p = p || {}; const c = (k, n) => clip(String(p[k] || '').trim(), n);
  const REL = ['부', '모', '조부', '조모', '기타'];
  // 보호자 연락처 여러 개: [{rel,name,phone}] → '모 · 김가상 · 010-0000-0000 / 부 · …' (회원정보 '보호자 목록'과 같은 형식)
  let phone = c('phone', 20);
  if (Array.isArray(p.contacts)) {
    phone = p.contacts.slice(0, 6).map(x => {
      x = x || {}; const rel = REL.indexOf(String(x.rel)) >= 0 ? String(x.rel) : '기타';
      const nm = clip(String(x.name || '').replace(/[·\/]/g, ' ').trim(), 20), ph = clip(String(x.phone || '').replace(/[^\d\-]/g, ''), 20);
      return ph ? [rel, nm || '-', ph].join(' · ') : '';
    }).filter(Boolean).join(' / ');
  }
  const age = /^\d{1,2}$/.test(String(p.age || '').trim()) ? String(p.age).trim() : '';
  return { birth: c('birth', 10), grade: c('grade', 10), phone: phone, addr: c('addr', 120), size: c('size', 10), height: c('height', 6), weight: c('weight', 6), wish: c('wish', 120), age: age };
}
function saveProfile(id, kid, p) {
  const t = tabRows(PROF_TAB), x = t.list.find(r => r.v[0] === id);
  const row = [id, kid, p.birth, p.grade, p.phone, p.addr, p.size, p.height, p.weight, p.wish, nowStr(), '대기', p.age];
  const at = x ? x.row : t.sh.getLastRow() + 1;
  t.sh.getRange(at, 1, 1, row.length).setNumberFormat('@').setValues([row]);
}
function savePhoto(id, kid, data) {
  data = String(data || '');
  if (!data) return;
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(data) || data.length > 48000) throw new Error('사진이 너무 크거나 형식이 맞지 않습니다');
  const t = tabRows(PHOTO_TAB), x = t.list.find(r => r.v[0] === id);
  const at = x ? x.row : t.sh.getLastRow() + 1;
  t.sh.getRange(at, 1, 1, 4).setNumberFormat('@').setValues([[id, kid, data, nowStr()]]);
}
function profileOf(id) {
  const x = tabRows(PROF_TAB).list.find(r => r.v[0] === id); if (!x) return null;
  const v = x.v;
  const contacts = String(v[4] || '').split(' / ').map(t => t.split(' · ')).filter(t => t.length === 3).map(t => ({ rel: t[0], name: t[1] === '-' ? '' : t[1], phone: t[2] }));
  return { birth: v[2], grade: v[3], phone: v[4], contacts: contacts, addr: v[5], size: v[6], height: v[7], weight: v[8], wish: v[9], at: v[10], applied: v[11], age: v[12] || '' };
}
function photoOf(id) { const x = tabRows(PHOTO_TAB).list.find(r => r.v[0] === id); return x ? x.v[2] : ''; }
function newToken(a) {
  const tk = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const list = String(a.v[7] || '').split(',').filter(Boolean).slice(-2).concat([sha(tk)]);   // 기기 3대까지
  a.sh.getRange(a.row, 8, 1, 2).setValues([[list.join(','), nowStr()]]);
  return tk;
}
function pinKey(kid) { return 'lg_' + Utilities.base64EncodeWebSafe(kid); }
function pinOk(r, pin) { const pv = String(r.v[6]).split(':'); return pv.length === 2 && sha(pv[0] + pin) === pv[1]; }
/** 아이 기준 PIN 실패: 5번 → 10분, 하루 20번 → 6시간 */
function pinFail(cache, kid) {
  const k = pinKey(kid), n = Number(cache.get(k) || 0) + 1, d = Number(cache.get(k + 'd') || 0) + 1;
  cache.put(k, String(n), 600); cache.put(k + 'd', String(d), 21600); return n;
}
function pinLock(cache, kid) {
  const k = pinKey(kid);
  if (Number(cache.get(k + 'd') || 0) >= 20) return 'PIN을 너무 많이 틀려 몇 시간 동안 로그인할 수 없습니다. 감독님께 문의해 주세요';
  if (Number(cache.get(k) || 0) >= 5) return 'PIN을 여러 번 틀려 10분 동안 로그인할 수 없습니다';
  return '';
}
function acctPublic(req) {
  const act = req.action, cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { ok: false, error: '잠시 후 다시 시도해 주세요' };
  try {
    if (act === 'signup') {
      const kid = String(req.kid || '').trim(), parent = clip(String(req.parent || '').trim(), 20), last4 = String(req.last4 || ''), pin = String(req.pin || '');
      const many = Number(cache.get('sg_n') || 0); if (many > 60) return { ok: false, error: '가입이 몰리고 있어요. 잠시 후 다시 시도해 주세요' };
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      if (rowObjs(readTab(ss, '명단')).map(o => o['이름']).indexOf(kid) < 0) return { ok: false, error: '명단에 없는 이름입니다. 이름을 확인하거나 감독님께 문의해 주세요.' };
      if (!parent) return { ok: false, error: '관계(부·모 등)를 골라 주세요' };
      if (!/^\d{4}$/.test(last4)) return { ok: false, error: '휴대폰 끝 4자리를 입력해 주세요' };
      if (!/^\d{4}$/.test(pin)) return { ok: false, error: 'PIN은 숫자 4자리입니다' };
      if (req.consent !== true) return { ok: false, error: '개인정보 수집·이용에 동의해야 가입할 수 있습니다' };
      const lk = pinLock(cache, kid); if (lk) return { ok: false, error: lk };
      const t = tabRows(ACCT_TAB), mine = t.list.filter(x => x.v[3] === kid && x.v[2] !== '삭제');
      if (mine.some(x => x.v[5] === last4)) return { ok: false, error: '이미 가입된 보호자입니다. 로그인해 주세요.' };
      if (mine.some(x => pinOk(x, pin))) { pinFail(cache, kid); return { ok: false, error: '같은 아이의 다른 보호자가 쓰는 PIN이에요. 다른 PIN을 정해 주세요.' }; }
      if (t.list.length > 2000) return { ok: false, error: '가입 한도' };
      cache.put('sg_n', String(many + 1), 600);
      const id = 'A' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
      const salt = Utilities.getUuid().slice(0, 8), auto = phoneMatches(kid, last4);
      const row = [id, nowStr(), auto ? '승인' : '대기', kid, parent, last4, salt + ':' + sha(salt + pin), '', '', '', CONSENT_VER + ' ' + nowStr(), auto ? '자동(연락처 일치)' : '', auto ? nowStr() : ''];
      t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
      const a = { row: t.sh.getLastRow(), v: row, sh: t.sh };
      saveProfile(id, kid, cleanProfile(req.profile));
      try { savePhoto(id, kid, req.photo); } catch (e) { /* 사진 실패해도 가입은 유지 */ }
      const token = newToken(a);
      if (!auto && autoOn('acct_wait')) try { notify('관리자', activeSubs('관리자'), '보호자 가입 승인 요청 · ' + kid, parent + ' (끝 ' + last4 + ') · 관리자 콘솔에서 승인해 주세요', 'admin.html#accounts', parent); } catch (e) {}
      return { ok: true, token: token, account: acctOut(a) };
    }
    if (act === 'login') {
      const kid = String(req.kid || '').trim(), last4 = String(req.last4 || ''), pin = String(req.pin || '');
      const lk = pinLock(cache, kid); if (lk) return { ok: false, error: lk };
      const t = tabRows(ACCT_TAB), x = t.list.find(r => r.v[3] === kid && r.v[2] !== '삭제' && (!last4 || r.v[5] === last4) && pinOk(r, pin));
      if (!x) { const n = pinFail(cache, kid); Utilities.sleep(800); return { ok: false, error: '아이 이름 또는 PIN이 맞지 않습니다' + (n >= 3 && n < 5 ? ' (' + (5 - n) + '번 남음)' : '') }; }
      if (x.v[2] === '중지') return { ok: false, error: '사용이 중지된 계정입니다. 감독님께 문의해 주세요.' };
      cache.remove(pinKey(kid));
      const a = { row: x.row, v: x.v, sh: t.sh };
      return { ok: true, token: newToken(a), account: acctOut(a) };
    }
    const a = acctByToken(req.token);
    if (!a) return { ok: false, auth: false, error: '다시 로그인해 주세요' };
    if (act === 'logout') {
      const h = sha(req.token), pk = String(req.push || '');
      a.sh.getRange(a.row, 8).setValue(String(a.v[7]).split(',').filter(x => x && x !== h).join(','));
      // 이 기기의 아이 대상 알림 끊기: 계정에 걸린 알림토큰(이 기기 것일 때)과 기기-아이 연결
      if (TOKEN_RE.test(pk)) {
        if (a.v[9] === pk) a.sh.getRange(a.row, 10).setValue('');
        const st = tabRows(SUBKID_TAB), y = st.list.find(r => r.v[0] === pk); if (y) st.sh.getRange(y.row, 2, 1, 2).setValues([['', nowStr()]]);
      }
      return { ok: true };
    }
    if (act === 'me') {
      const reads = tabRows(READ_TAB).list.filter(r => r.v[1] === a.v[0]).slice(-300).map(r => r.v[0]);
      let mine = [];
      if (a.v[2] === '승인') { const tg = noticeTargets(), ids = Object.keys(tg).filter(id => tg[id].kids.indexOf(a.v[3]) >= 0);
        if (ids.length) mine = readNotices(400, false).filter(r => ids.indexOf(r[7]) >= 0).slice(0, 30).map(r => [r[0], r[2], r[3], r[4], r[7]]); }
      return { ok: true, account: acctOut(a), profile: profileOf(a.v[0]), photo: req.photo ? photoOf(a.v[0]) : undefined, reads: reads, notices: mine };
    }
    if (act === 'profileSave') {
      saveProfile(a.v[0], a.v[3], cleanProfile(req.profile));
      if (req.photo) savePhoto(a.v[0], a.v[3], req.photo);
      return { ok: true, profile: profileOf(a.v[0]) };
    }
    if (act === 'boardAsk') return { ok: true, asks: a.v[2] === '승인' ? boardAsks(a.v[3]) : [] };
    if (act === 'boardReply') {
      if (a.v[2] !== '승인') return { ok: false, error: '가입 승인 후 회신할 수 있어요' };
      const id = String(req.id || ''), r = String(req.reply || ''), memo = clip(String(req.memo || '').replace(/[\r\n]+/g, ' ').trim(), 100);
      if (REPLIES.indexOf(r) < 0) return { ok: false, error: '참여 또는 불참을 골라 주세요' };
      const ask = boardAsks(a.v[3]).find(x => x.id === id);
      if (!ask) return { ok: false, error: '회신할 수 없는 공지입니다' };
      if (!ask.open) return { ok: false, error: '회신 마감이 지났어요. 감독님께 직접 연락해 주세요' };
      const t = tabRows(REPLY_TAB), x = t.list.find(z => z.v[0] === id && z.v[1] === a.v[3]);
      const row = [id, a.v[3], r, memo, a.v[0], a.v[4], nowStr()];
      t.sh.getRange(x ? x.row : t.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
      return { ok: true, ask: Object.assign(ask, { reply: r, memo: memo, at: row[6], by: a.v[4] }) };
    }
    if (act === 'acctToken') { const tk = String(req.push || ''); a.sh.getRange(a.row, 10).setValue(TOKEN_RE.test(tk) ? tk : ''); return { ok: true }; }
    if (act === 'ack') {
      if (a.v[2] !== '승인') return { ok: true, skipped: true };
      const ids = (req.ids || []).map(String).filter(x => /^N[0-9a-f]{12}$/.test(x)).slice(0, 60);
      if (!ids.length) return { ok: true };
      const t = tabRows(READ_TAB), have = new Set(t.list.filter(r => r.v[1] === a.v[0]).map(r => r.v[0]));
      const rows = ids.filter(x => !have.has(x)).map(x => [x, a.v[0], a.v[3], nowStr()]);
      if (rows.length) t.sh.getRange(t.sh.getLastRow() + 1, 1, rows.length, 4).setNumberFormat('@').setValues(rows);
      return { ok: true, added: rows.length };
    }
    return { ok: false, error: '알 수 없는 요청' };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  } finally { lock.releaseLock(); }
}
function acctAdmin(req, who) {
  const act = req.action, P = PropertiesService.getScriptProperties();
  if (act === 'joinCode') {
    if (req.set !== undefined) {
      const c = String(req.set || '').trim().toUpperCase();
      if (c && !/^[A-Z0-9]{4,12}$/.test(c)) return { ok: false, error: '가입코드는 영문·숫자 4~12자입니다' };
      if (c) P.setProperty('JOIN_CODE', c); else P.deleteProperty('JOIN_CODE');
      writeLog(who, [{ tab: '보호자계정', action: c ? '가입코드 변경' : '가입 닫기', target: '', detail: '' }]);
    }
    return { ok: true, code: P.getProperty('JOIN_CODE') || '', reqRemind: !!P.getProperty('REQ_REMIND') };
  }
  if (act === 'accounts') {
    const profs = {}; tabRows(PROF_TAB).list.forEach(r => profs[r.v[0]] = r.v);
    const photos = {}; tabRows(PHOTO_TAB).list.forEach(r => photos[r.v[0]] = !!r.v[2]);
    const list = tabRows(ACCT_TAB).list.filter(r => r.v[2] !== '삭제').map(r => {
      const v = r.v, p = profs[v[0]];
      return { id: v[0], joined: v[1], state: v[2], kid: v[3], parent: v[4], last4: v[5], lastLogin: v[8], push: !!v[9], consent: v[10], by: v[11], at: v[12], photo: !!photos[v[0]],
        profile: p ? { birth: p[2], grade: p[3], phone: p[4], addr: p[5], size: p[6], height: p[7], weight: p[8], wish: p[9], at: p[10], applied: p[11] } : null };
    });
    return { ok: true, accounts: list, code: P.getProperty('JOIN_CODE') || '', reqRemind: !!P.getProperty('REQ_REMIND') };
  }
  if (act === 'acctPhoto') return { ok: true, photo: photoOf(String(req.id || '')) };
  if (act === 'acctSet') {
    const t = tabRows(ACCT_TAB), x = t.list.find(r => r.v[0] === String(req.id || ''));
    if (!x) return { ok: false, error: '계정을 찾지 못했습니다' };
    if (req.applied) { const pt = tabRows(PROF_TAB), pr = pt.list.find(r => r.v[0] === x.v[0]); if (pr) pt.sh.getRange(pr.row, 12).setValue('반영'); return { ok: true }; }
    const st = String(req.state || '');
    if (['승인', '중지', '삭제', '대기'].indexOf(st) < 0) return { ok: false, error: '상태 값 오류' };
    t.sh.getRange(x.row, 3).setValue(st); t.sh.getRange(x.row, 12, 1, 2).setValues([[who, nowStr()]]);
    if (st === '삭제' || st === '중지') t.sh.getRange(x.row, 8).setValue('');
    if (st === '삭제') {   // 개인정보·사진도 지움 (계정 행은 기록용으로 상태만 남김)
      [PROF_TAB, PHOTO_TAB].forEach(n => { const tt = tabRows(n), y = tt.list.find(r => r.v[0] === x.v[0]); if (y) tt.sh.deleteRow(y.row); });
      t.sh.getRange(x.row, 7).setValue(''); t.sh.getRange(x.row, 10).setValue('');
    }
    writeLog(who, [{ tab: '보호자계정', action: st, target: x.v[3] + ' · ' + x.v[4], detail: '' }]);
    if (st === '승인' && TOKEN_RE.test(x.v[9] || '') && autoOn('acct_ok')) try { notify('개인', [{ token: x.v[9], row: 0 }], '가입이 승인됐어요', x.v[3] + ' 보호자 계정을 이제 쓸 수 있어요.', './', who); } catch (e) {}
    return { ok: true };
  }
  if (act === 'reads') {
    const accts = tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인').map(r => ({ id: r.v[0], kid: r.v[3], parent: r.v[4], push: !!r.v[9], joined: r.v[1] }));
    const reads = {}; tabRows(READ_TAB).list.forEach(r => { (reads[r.v[0]] = reads[r.v[0]] || {})[r.v[1]] = r.v[3]; });
    const tg = noticeTargets();
    const notices = readNotices(Number(req.limit) || 20, false).filter(r => r[1] === '보호자' || /^보호자:/.test(r[1])).map(r => ({ id: r[7], at: r[0], title: r[2], body: r[3], url: r[4], who: r[5], target: tg[r[7]] ? tg[r[7]].label : '', kids: tg[r[7]] ? tg[r[7]].kids : undefined }));
    return { ok: true, accounts: accts, reads: reads, notices: notices };
  }
  if (act === 'remind') {
    const n = readNotices(400, false).find(r => r[7] === String(req.id || '') && (r[1] === '보호자' || /^보호자:/.test(r[1])));
    if (!n) return { ok: false, error: '알림을 찾지 못했습니다' };
    const cd = remindCool('n_' + n[7]); if (cd) return { ok: false, error: cd };
    const read = new Set(tabRows(READ_TAB).list.filter(r => r.v[0] === n[7]).map(r => r.v[1]));
    const tg = noticeTargets()[n[7]];
    const subs = tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인' && !read.has(r.v[0]) && (!tg || tg.kids.indexOf(r.v[3]) >= 0) && TOKEN_RE.test(r.v[9] || '')).map(r => ({ token: r.v[9], row: 0 }));
    const uniq = []; subs.forEach(s => { if (!uniq.some(u => u.token === s.token)) uniq.push(s); });
    if (!uniq.length) return { ok: false, error: '알림을 켠 미확인 보호자가 없습니다' };
    remindCool('n_' + n[7], true);
    const r = notify('리마인드', uniq, clip('[다시 알림] ' + n[2].replace(/^\[다시 알림\]\s*/, ''), 60), n[3], n[4] || './', who);
    writeLog(who, [{ tab: '알림', action: '리마인드', target: n[2], detail: r.sent + '대 발송' }]);
    return { ok: true, sent: r.sent, failed: r.failed };
  }
  if (act === 'autoGet') {
    const since = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), ns = readNotices(400, false), off = autoOff(), items = {};
    Object.keys(AUTO_KEYS).forEach(k => {
      const hit = ns.filter(r => AUTO_KEYS[k].test(r[2]));
      items[k] = { on: k === 'req_remind' ? !!P.getProperty('REQ_REMIND') : k === 'pick_soon' ? !!P.getProperty('PICK_SOON') : off.indexOf(k) < 0, n30: hit.filter(r => r[0] >= since).length, last: hit[0] ? hit[0][0] : '' };
    });
    return { ok: true, items: items, admins: activeSubs('관리자').length };
  }
  if (act === 'autoSet') {
    const k = String(req.item || ''), on = !!req.on;
    if (!AUTO_KEYS[k]) return { ok: false, error: '알 수 없는 항목' };
    if (k === 'req_remind') return acctAdmin({ action: 'reqRemind', on: on }, who);
    if (k === 'pick_soon') {
      ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'remindPickups').forEach(t => ScriptApp.deleteTrigger(t));
      if (on) { ScriptApp.newTrigger('remindPickups').timeBased().everyMinutes(5).create(); P.setProperty('PICK_SOON', '10'); } else P.deleteProperty('PICK_SOON');
      writeLog(who, [{ tab: '자동알림', action: on ? '켜기' : '끄기', target: k, detail: '' }]);
      return { ok: true, on: on };
    }
    let off = autoOff().filter(x => x !== k); if (!on) off.push(k);
    P.setProperty('AUTO_OFF', JSON.stringify(off));
    writeLog(who, [{ tab: '자동알림', action: on ? '켜기' : '끄기', target: k, detail: '' }]);
    return { ok: true, on: on };
  }
  if (act === 'reqRemind') {
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'remindRequests').forEach(t => ScriptApp.deleteTrigger(t));
    if (req.on) { ScriptApp.newTrigger('remindRequests').timeBased().everyMinutes(15).create(); P.setProperty('REQ_REMIND', '30'); }
    else P.deleteProperty('REQ_REMIND');
    writeLog(who, [{ tab: '보호자요청', action: req.on ? '재알림 켜기' : '재알림 끄기', target: '', detail: '' }]);
    return { ok: true, on: !!req.on };
  }
  return { ok: false, error: '알 수 없는 요청' };
}
/** 다시 알림은 같은 글에 30분에 한 번만 (알림이 연달아 울리지 않게) */
function remindCool(k, mark) {
  const c = CacheService.getScriptCache(); k = 'rmd_' + k;
  if (mark) { c.put(k, String(Date.now()), 1800); return ''; }
  const t = Number(c.get(k) || 0); if (!t) return '';
  return '방금 다시 알림을 보냈어요. ' + Math.max(1, Math.ceil((1800e3 - (Date.now() - t)) / 60e3)) + '분 뒤에 다시 보낼 수 있어요';
}
/* ===================== 공지사항 게시판 =====================
 * 비공개 시트 '공지사항' 탭. 보호자 앱은 GET ?action=board 로 게시 중인 글만 받습니다. */
function boardPosts(all) {
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), files = boardFiles();
  return tabRows(BOARD_TAB).list.filter(r => r.v[0] && r.v[8] !== '삭제').map(r => {
    const v = r.v, live = v[8] === '게시' && (!v[5] || v[5] <= today) && (!v[6] || today <= v[6]);
    return { id: v[0], at: v[1], title: v[2], body: v[3], pin: v[4] === 'Y', start: v[5], end: v[6], who: all ? v[7] : undefined, state: v[8], edited: v[9], live: live, files: files[v[0]] || [] };
  }).filter(p => all || p.live).sort((a, b) => (b.pin - a.pin) || (a.at < b.at ? 1 : a.at > b.at ? -1 : +b.id - +a.id)).slice(0, all ? 300 : 50);
}
function boardAdmin(req, who) {
  const act = req.action;
  if (act === 'boardList') return { ok: true, posts: boardPosts(true), reads: boardReads(), forms: boardForms(), replies: boardReplies() };
  if (act === 'fileStart') return fileStart(req, who);
  if (act === 'fileChunk') return fileChunk(req, who);
  if (act === 'noticeCfg') {
    const P = PropertiesService.getScriptProperties();
    if (req.set) {
      const c = req.set || {}, v = { account: clip(String(c.account || '').trim(), 80), payHow: clip(String(c.payHow || '').trim(), 120) };
      P.setProperty('NOTICE_CFG', JSON.stringify(v));
      writeLog(who, [{ tab: '공지사항', action: '경기 공지 기본값 저장', target: '', detail: '' }]);
    }
    let cfg = {}; try { cfg = JSON.parse(P.getProperty('NOTICE_CFG') || '{}'); } catch (e) {}
    return { ok: true, cfg: cfg };
  }
  if (act === 'boardRemind') {
    const p = tabRows(BOARD_TAB).list.find(r => r.v[0] === String(req.id || '') && r.v[8] === '게시');
    if (!p) return { ok: false, error: '게시 중인 공지를 찾지 못했습니다' };
    const cd = remindCool('b_' + p.v[0]); if (cd) return { ok: false, error: cd };
    const fm = tabRows(FORM_TAB).list.find(r => r.v[0] === p.v[0]), tk = fm ? String(fm.v[4] || '').split(',').filter(Boolean) : [];  // 경기 공지 대상 아이만
    const read = new Set(tabRows(BREAD_TAB).list.filter(r => r.v[0] === p.v[0] && r.v[2]).map(r => r.v[2])), uniq = [], seen = new Set();
    tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인' && !read.has(r.v[0]) && (!tk.length || tk.indexOf(r.v[3]) >= 0) && TOKEN_RE.test(r.v[9] || '')).forEach(r => { if (!seen.has(r.v[9])) { seen.add(r.v[9]); uniq.push({ token: r.v[9], row: 0 }); } });
    if (!uniq.length) return { ok: false, error: '알림을 켠 안 읽은 회원이 없습니다' };
    remindCool('b_' + p.v[0], true);
    const r = notify('리마인드', uniq, clip('[공지 다시 알림] ' + p.v[2], 60), clip(String(p.v[3]).replace(/\s+/g, ' '), 120), './?view=board&id=' + p.v[0], who);
    writeLog(who, [{ tab: '공지사항', action: '리마인드', target: p.v[2], detail: r.sent + '대 발송' }]);
    return { ok: true, sent: r.sent, failed: r.failed };
  }
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) return { ok: false, error: '잠시 후 다시 시도해 주세요' };
  try {
    const t = tabRows(BOARD_TAB), id = String(req.id || ''), x = id ? t.list.find(r => r.v[0] === id) : null;
    if (id && !x) return { ok: false, error: '글을 찾을 수 없습니다' };
    if (x && x.v[8] === '삭제') return { ok: false, error: '이미 삭제된 공지입니다' };
    if (act === 'boardDel') {
      t.sh.getRange(x.row, 9, 1, 2).setValues([['삭제', nowStr()]]);
      trashFiles(id, tabRows(FILE_TAB).list.filter(r => r.v[0] === id).map(r => r.v[1]));
      writeLog(who, [{ tab: '공지사항', action: '삭제', target: x.v[2], detail: '' }]);
      return { ok: true };
    }
    const title = clip(String(req.title || '').trim(), 80), body = clip(String(req.body || '').trim(), 3000);
    const D = /^\d{4}-\d{2}-\d{2}$/, start = String(req.start || ''), end = String(req.end || '');
    if (!title) return { ok: false, error: '제목을 입력하세요' };
    if (!body) return { ok: false, error: '내용을 입력하세요' };
    if ((start && !D.test(start)) || (end && !D.test(end))) return { ok: false, error: '게시 기간 형식이 맞지 않습니다' };
    if (start && end && end < start) return { ok: false, error: '게시 종료일이 시작일보다 빠릅니다' };
    const state = req.draft ? '대기' : req.hidden ? '숨김' : '게시', pin = req.pin ? 'Y' : '';
    let no = id;
    const changed = !x || title !== x.v[2] || body !== x.v[3] || (x.v[8] !== '게시' && state === '게시');  // 고정·기간만 바꾸면 '새 글'로 다시 뜨지 않게
    if (x) t.sh.getRange(x.row, 3, 1, 8).setNumberFormat('@').setValues([[title, body, pin, start, end, x.v[7], state, changed ? nowStr() : x.v[9]]]);
    else {
      no = String(t.list.reduce((m, r) => Math.max(m, +r.v[0] || 0), 0) + 1);
      t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, 10).setNumberFormat('@').setValues([[no, nowStr(), title, body, pin, start, end, who, state, '']]);
    }
    writeLog(who, [{ tab: '공지사항', action: x ? '수정' : '작성', target: title, detail: clip((pin ? '[고정] ' : '') + (state !== '게시' ? '[' + state + '] ' : '') + (start || end ? start + '~' + end + ' ' : '') + body, 300) }]);
    if (req.form) saveForm(no, req);
    if (Array.isArray(req.files)) saveFiles(no, req.files);
    let push = null;
    const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    if (req.push && state === '게시' && start && start > today) push = { ok: false, error: '게시 시작일 전이라 알림은 보내지 않았어요. 시작일에 [알림 발송]에서 보내 주세요' };
    else if (req.push && state === '게시') {
      const pr = { title: '[공지] ' + title, body: clip(body.replace(/\s+/g, ' '), 120), url: './?view=board&id=' + no };
      if (Array.isArray(req.kids) && req.kids.length) { pr.kids = req.kids; pr.label = req.label || '공지 대상'; }
      push = sendPush(pr, who);
    }
    return { ok: true, id: no, push: push };
  } finally { lock.releaseLock(); }
}

/* ===================== 앱 설치·방문 기록 =====================
 * 보호자 앱이 열릴 때(같은 기기는 30분에 한 번) 익명 기기ID로 기록합니다. 이름·전화·IP는 남기지 않습니다.
 * 설치 = 홈 화면에 추가한 앱으로 연 적이 있는 기기. 기록은 이 코드를 배포한 뒤부터 쌓입니다 (지우거나 앱을 삭제한 것은 알 수 없음). */
function visit(req) {
  const dev = String(req.dev || ''); if (!DEV_RE.test(dev)) return { ok: false, error: '기기 정보가 없습니다' };
  const cache = CacheService.getScriptCache();
  if (cache.get('vt_' + dev)) return { ok: true, skipped: true };
  const n = Number(cache.get('vt_n') || 0); if (n > 600) return { ok: true, skipped: true };
  cache.put('vt_n', String(n + 1), 60); cache.put('vt_' + dev, '1', 1500);
  const os = ['iOS', 'Android', 'PC'].indexOf(req.os) >= 0 ? req.os : '기타', inst = !!req.inst, push = !!req.push;
  let acc = null; if (req.token) { try { const a = acctByToken(req.token); if (a && a.v[2] === '승인') acc = a; } catch (e) {} }
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return { ok: true, skipped: true };
  try {
    const now = nowStr(), day = now.slice(0, 10), t = tabRows(DEV_TAB), x = t.list.find(r => r.v[0] === dev);
    const first = !x || String(x.v[2]).slice(0, 10) !== day;
    const instAt = x && x.v[4] ? x.v[4] : (inst ? now : '');
    const row = [dev, x ? x.v[1] : now, now, String((x ? +x.v[3] || 0 : 0) + 1), instAt, os, push ? 'Y' : '', acc ? acc.v[0] : (x ? x.v[7] : ''), acc ? acc.v[3] : (x ? x.v[8] : '')];
    t.sh.getRange(x ? x.row : t.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    const d = tabRows(DAY_TAB), y = d.list.find(r => r.v[0] === day);
    const dr = [day, String((y ? +y.v[1] || 0 : 0) + (first ? 1 : 0)), String((y ? +y.v[2] || 0 : 0) + 1), String((y ? +y.v[3] || 0 : 0) + (first && inst ? 1 : 0))];
    d.sh.getRange(y ? y.row : d.sh.getLastRow() + 1, 1, 1, 4).setNumberFormat('@').setValues([dr]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function visitStats() {
  const now = new Date(), day = k => Utilities.formatDate(new Date(now.getTime() - k * 864e5), 'Asia/Seoul', 'yyyy-MM-dd');
  const devs = tabRows(DEV_TAB).list.map(r => r.v), by = {}, ib = {};
  devs.forEach(v => { by[v[5]] = (by[v[5]] || 0) + 1; if (v[4]) ib[v[5]] = (ib[v[5]] || 0) + 1; });
  const since = k => devs.filter(v => String(v[2]).slice(0, 10) >= day(k)).length;
  const days = {}; tabRows(DAY_TAB).list.forEach(r => days[r.v[0]] = { dev: +r.v[1] || 0, visits: +r.v[2] || 0, inst: +r.v[3] || 0 });
  const daily = []; for (let k = 13; k >= 0; k--) { const d = day(k); daily.push(Object.assign({ date: d }, days[d] || { dev: 0, visits: 0, inst: 0 })); }
  return { devices: devs.length, installed: devs.filter(v => v[4]).length, push: devs.filter(v => v[6] === 'Y').length, members: devs.filter(v => v[7]).length,
    visits: devs.reduce((a, v) => a + (+v[3] || 0), 0), today: since(0), d7: since(6), d30: since(29), byOs: by, instByOs: ib, daily: daily,
    since: devs.reduce((m, v) => (!m || v[1] < m) ? v[1] : m, '') };
}
/* 공지 읽음: 보호자 앱에서 공지를 펼쳐 본 기기를 기록. 회원 로그인한 기기는 계정(아이)으로 묶어 누가 읽었는지 보여 줍니다. */
function boardRead(req) {
  const no = String(req.no || ''), dev = String(req.dev || '');
  if (!/^\d{1,6}$/.test(no) || !DEV_RE.test(dev)) return { ok: false, error: '요청이 올바르지 않습니다' };
  const cache = CacheService.getScriptCache(), ck = 'br_' + no + '_' + dev;
  if (cache.get(ck)) return { ok: true, skipped: true };
  let acc = null; if (req.token) { try { const a = acctByToken(req.token); if (a && a.v[2] === '승인') acc = a; } catch (e) {} }
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return { ok: true, skipped: true };
  try {
    if (!tabRows(BOARD_TAB).list.some(r => r.v[0] === no)) return { ok: false, error: '없는 공지입니다' };
    const t = tabRows(BREAD_TAB), x = t.list.find(r => r.v[0] === no && r.v[1] === dev);
    if (x) { if (acc && !x.v[2]) t.sh.getRange(x.row, 3, 1, 2).setNumberFormat('@').setValues([[acc.v[0], acc.v[3]]]); }
    else t.sh.getRange(t.sh.getLastRow() + 1, 1, 1, 5).setNumberFormat('@').setValues([[no, dev, acc ? acc.v[0] : '', acc ? acc.v[3] : '', nowStr()]]);
    if (acc || x) cache.put(ck, '1', 21600);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
/* 경기 공지 양식: 다시 불러와 고쳐 쓰고, 월간 스케줄과 이어 주는 정보 (공지번호별 1줄) */
function saveForm(no, req) {
  const form = JSON.stringify(req.form || {}); if (form.length > 45000) throw new Error('공지 양식이 너무 큽니다');
  const kind = clip(String(req.kind || '경기'), 20), label = clip(String(req.label || '').replace(/[\r\n]/g, ' '), 60);
  const kids = (Array.isArray(req.kids) ? req.kids : []).map(k => clip(String(k || '').trim(), 20)).filter(Boolean).slice(0, 300).join(',');
  const t = tabRows(FORM_TAB), x = t.list.find(r => r.v[0] === String(no));
  const row = [String(no), kind, form, label, kids, clip(String(req.evKey || ''), 120), nowStr()];
  t.sh.getRange(x ? x.row : t.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
}
function boardForms() {
  const out = {}; tabRows(FORM_TAB).list.forEach(r => { let f = null; try { f = JSON.parse(r.v[2] || 'null'); } catch (e) {} out[r.v[0]] = { kind: r.v[1], form: f, label: r.v[3], kids: r.v[4] ? r.v[4].split(',') : [], evKey: r.v[5], at: r.v[6] }; });
  return out;
}
/** 회신: 공지번호 → 아이 → {r, memo, at, by} */
function boardReplies() {
  const out = {}; tabRows(REPLY_TAB).list.forEach(z => { (out[z.v[0]] = out[z.v[0]] || {})[z.v[1]] = { r: z.v[2], memo: z.v[3], by: z.v[5], at: z.v[6] }; });
  return out;
}
/** 이 아이가 대상인 게시 중 경기 공지 (회신 받기 켠 것) */
function boardAsks(kid) {
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), live = {};
  boardPosts(false).forEach(p => { live[p.id] = p; });
  const F = boardForms(), R = boardReplies(), out = [];
  Object.keys(F).forEach(no => {
    const fm = F[no], f = fm.form || {}, rp = f.reply || {};
    if (fm.kind !== '경기' || !live[no] || rp.on === false || fm.kids.indexOf(kid) < 0) return;
    const until = /^\d{4}-\d{2}-\d{2}$/.test(rp.by || '') ? rp.by : (/^\d{4}-\d{2}-\d{2}$/.test(f.d1 || '') ? f.d1 : '');
    const m = (R[no] || {})[kid] || {};
    out.push({ id: no, title: live[no].title, until: until, open: !until || today <= until, reply: m.r || '', memo: m.memo || '', at: m.at || '', by: m.by || '' });
  });
  return out;
}
function boardReads() {
  const posts = {}; tabRows(BREAD_TAB).list.forEach(r => { const p = posts[r.v[0]] = posts[r.v[0]] || { devs: 0, acc: {} }; p.devs++; if (r.v[2] && !p.acc[r.v[2]]) p.acc[r.v[2]] = r.v[4]; });
  const accounts = tabRows(ACCT_TAB).list.filter(r => r.v[2] === '승인').map(r => ({ id: r.v[0], kid: r.v[3], parent: r.v[4], push: !!r.v[9] }));
  return { posts: posts, accounts: accounts };
}

/* ===================== 픽업 10분 전 알림 =====================
 * 보호자 앱의 computeDay(기본 시간표 + 변경 탭)와 같은 규칙으로 그날 버스 탑승을 계산합니다. */
const RIDE_TYPES = ['결석', '개인픽업', '장소변경', '시간변경', '추가탑승', '휴강', '경기'];
function rideTime(s) {
  if (!s) return null; const m = String(s).match(/(\d{1,2})\s*[:시]\s*(\d{2})?/); if (!m) return null;
  let h = +m[1]; const mi = +(m[2] || 0);
  if (/오전|AM/i.test(s)) { if (h === 12) h = 0; } else if (h < 9) h += 12;
  return h * 60 + mi;
}
/** '2026-12-09' 등 → 20261209 (연도 없는 12/9는 올해) */
function rideDay(s, year) {
  if (!s) return null; s = String(s).trim(); let m, y, mo, d;
  if ((m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) { mo = +m[1]; d = +m[2]; y = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})\s*[/.월]\s*(\d{1,2})/))) { y = year; mo = +m[1]; d = +m[2]; }
  else return null;
  const dt = new Date(y, mo - 1, d); if (isNaN(dt)) return null;
  return dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();
}
/** dk=20261218, wd='금' → [{name, session, time(분), place}] (그날 버스 탑승만) */
function ridesOn(dk, wd) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), year = Math.floor(dk / 10000);
  const route = rowObjs(readTab(ss, '노선')).filter(r => r['요일'] && r['정류장']).map(r => ({ day: r['요일'], session: r['회차'] || '픽업', time: rideTime(r['시간']), place: r['정류장'] }));
  const find = (day, place, session) => route.filter(x => x.day === day && x.place === place && (!session || x.session === session));
  const isRide = e => e.kind === 'bus' || e.kind === 'tent';
  let E = [];
  rowObjs(readTab(ss, '명단')).forEach(r => {
    const name = r['이름']; if (!name) return;
    if (/휴원|퇴원|중단/.test((r['상태'] || '재원').trim())) return;
    const from = rideDay(r['등록일'], year); if (from && from > dk) return;
    String(r[wd] || '').trim().split(/\s*[\/,]\s*/).filter(Boolean).forEach(tok => {
      let v = tok.trim(), tent = false;
      if (/[?？]$/.test(v)) { tent = true; v = v.replace(/[?？]$/, '').trim(); }
      if (/^개인/.test(v)) { E.push({ name: name, kind: 'self', session: (v.split('@')[1] || '').trim() || undefined }); return; }
      if (/^저녁운동/.test(v)) { E.push({ name: name, kind: 'evening' }); return; }
      const pp = v.split('@').map(x => x && x.trim()), c = find(wd, pp[0], pp[1]);
      if (c.length) E.push({ name: name, kind: tent ? 'tent' : 'bus', session: c[0].session, time: c[0].time, place: pp[0] });
    });
  });
  let cancelled = false;
  rowObjs(readTab(ss, '변경')).forEach(r => {
    if (cancelled) return;
    const type = String(r['유형'] || '').replace(/\s/g, ''); if (!type && !r['시작일']) return;
    const st = rideDay(r['시작일'], year), en = r['종료일'] ? rideDay(r['종료일'], year) : st;
    if (!st || !en || en < st || RIDE_TYPES.indexOf(type) < 0) return;
    const c = { name: r['이름'] || '', type: type, session: r['회차'] || '', place: r['정류장'] || '', time: rideTime(r['시간']) };
    if (['휴강', '경기'].indexOf(type) < 0) { if (!c.name) return; if ((type === '장소변경' || type === '추가탑승') && !c.place) return; if (type === '시간변경' && c.time == null) return; }
    if (!(st <= dk && dk <= en)) return;
    const sm = e => !c.session || e.session === c.session;
    if (type === '휴강') { if (c.session) E = E.filter(e => !isRide(e) || e.session !== c.session); else cancelled = true; return; }
    if (type === '경기') return;
    if (type === '결석') { E = E.filter(e => !(e.name === c.name && (!isRide(e) || sm(e)))); return; }
    if (type === '개인픽업') { E = E.filter(e => !(e.name === c.name && isRide(e) && sm(e))); if (!E.some(e => e.name === c.name && e.kind === 'self')) E.push({ name: c.name, kind: 'self' }); return; }
    if (type === '장소변경' || type === '시간변경') {
      E.filter(e => e.name === c.name && sm(e) && isRide(e)).forEach(e => {
        if (c.place) { e.place = c.place; if (c.time == null) { const f = find(wd, c.place, e.session)[0] || find(wd, c.place)[0]; if (f) { e.time = f.time; e.session = f.session; } } }
        if (c.time != null) e.time = c.time;
      });
      return;
    }
    if (type === '추가탑승') {
      const f = find(wd, c.place, c.session)[0], session = c.session || (f ? f.session : '추가 픽업');
      if (c.time == null && !f) return;
      E = E.filter(e => !(e.name === c.name && e.kind === 'self'));
      E.push({ name: c.name, kind: 'bus', session: session, time: c.time != null ? c.time : f.time, place: c.place });
    }
  });
  if (cancelled) return [];
  return E.filter(e => isRide(e) && e.time != null).map(e => ({ name: e.name, session: e.session, time: e.time, place: e.place }));
}
/** 시간 트리거(5분마다): 탑승 10분 전(4~11분 남음)인 아이의 보호자에게 한 번 알림 */
function remindPickups() {
  const P = PropertiesService.getScriptProperties(); if (!P.getProperty('PICK_SOON')) return;
  const k = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd HH mm').split(' '), dk = +k[0];
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Math.floor(dk / 10000), Math.floor(dk / 100) % 100 - 1, dk % 100).getDay()];
  const nm = +k[1] * 60 + +k[2];
  const due = ridesOn(dk, wd).filter(x => x.time - nm >= 4 && x.time - nm <= 11);
  if (!due.length) return;
  const cache = CacheService.getScriptCache(), active = activeSubs('보호자');
  due.forEach(x => {
    const ck = 'pk_' + Utilities.base64EncodeWebSafe(dk + '|' + x.name + '|' + x.session + '|' + x.time);
    if (cache.get(ck)) return; cache.put(ck, '1', 21600);
    const subs = targetSubs([x.name], active); if (!subs.length) return;
    const hm = ('0' + Math.floor(x.time / 60)).slice(-2) + ':' + ('0' + x.time % 60).slice(-2);
    try { notify('개인', subs, '[픽업 10분 전] ' + x.name + ' ' + hm, x.place + ' · ' + x.session + ' · 늦으면 [감독님께 알리기]로 알려 주세요', './', '자동 알림'); } catch (e) {}
  });
}
/** 시간 트리거(15분마다): 30분 넘게 '대기'인 보호자 요청을 관리자에게 한 번 더 알림 (요청마다 1회) */
function remindRequests() {
  const P = PropertiesService.getScriptProperties(), mins = Number(P.getProperty('REQ_REMIND') || 0);
  if (!mins) return;
  const sh = privTab(REQ_TAB), last = sh.getLastRow(); if (last < 2) return;
  let done = {}; try { done = JSON.parse(P.getProperty('REQ_REMINDED') || '{}'); } catch (e) {}
  const now = Date.now(), due = [];
  sh.getRange(2, 1, last - 1, 9).getDisplayValues().forEach(r => {
    if (r[2] !== '대기' || done[r[0]]) return;
    const t = new Date(String(r[1]).replace(' ', 'T') + ':00+09:00').getTime();
    if (t && now - t >= mins * 60000 && now - t < 3 * 864e5) due.push(r);
  });
  if (!due.length) return;
  const head = due.slice(0, 3).map(r => r[3] + ' ' + r[5]).join(', ') + (due.length > 3 ? ' 외 ' + (due.length - 3) + '건' : '');
  notify('관리자', activeSubs('관리자'), '확인 안 한 보호자 요청 ' + due.length + '건', head + ' · ' + mins + '분 넘게 대기 중', 'admin.html#requests', '자동 재알림');
  due.forEach(r => done[r[0]] = 1);
  const keys = Object.keys(done); if (keys.length > 500) keys.slice(0, keys.length - 500).forEach(k => delete done[k]);
  P.setProperty('REQ_REMINDED', JSON.stringify(done));
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
