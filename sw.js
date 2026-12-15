/* 태풍FC 픽업 안내 — 서비스워커
 * - 화면(HTML): 네트워크 우선, 끊기면 저장해 둔 화면으로 열림
 * - 글꼴·라이브러리(CDN)·아이콘: 저장본을 먼저 쓰고 뒤에서 갱신
 * - 구글시트 데이터·관리자 저장·지도 타일: 관여하지 않음 (데이터 오프라인은 index.html 의 자체 캐시가 담당)
 * 배포 후 화면이 안 바뀌면 VERSION 숫자를 올리세요.
 */
const VERSION = 'fctp-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './tour.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/logo-256.png'];
const CDN = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;

  // 관리자 화면은 항상 네트워크 (저장하지 않음)
  if (same && /admin\.html$/.test(url.pathname)) return;

  // 보호자 화면: 네트워크 우선
  if (req.mode === 'navigate' && same) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // 같은 출처의 정적 파일, CDN: 저장본 먼저 + 뒤에서 갱신
  if ((same && /\.(png|svg|webmanifest|css|js)$/.test(url.pathname) && !/sw\.js$/.test(url.pathname)) || CDN.includes(url.hostname)) {
    e.respondWith(
      caches.open(VERSION).then(c => c.match(req).then(hit => {
        const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
  }
  // 그 외(구글시트, Apps Script, 지도 타일, 길찾기)는 브라우저 기본 동작
});
