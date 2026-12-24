/* 태풍FC 픽업 안내 — 서비스워커
 * - 화면(HTML): 네트워크 우선, 끊기면 저장해 둔 화면으로 열림
 * - 글꼴·라이브러리(CDN)·아이콘: 저장본을 먼저 쓰고 뒤에서 갱신
 * - 구글시트 데이터·관리자 저장·지도 타일: 관여하지 않음 (데이터 오프라인은 index.html 의 자체 캐시가 담당)
 * - 푸시 알림: Firebase가 보낸 data 메시지를 받아 알림을 띄우고, 누르면 해당 화면을 엽니다.
 * 배포 후 화면이 안 바뀌면 VERSION 숫자를 올리세요.
 */
const VERSION = 'fctp-v33';
const CORE = ['./', './index.html', './manifest.webmanifest', './tour.js', './tips.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/badge-96.png', './icons/logo-256.png', './push.js'];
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
        // 앱 화면만 index.html 저장본으로 덮어씀 (가이드·안내 페이지는 각자 주소로 저장)
        const isApp = /\/(index\.html)?$/.test(url.pathname);
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(isApp ? './index.html' : req, copy)); }
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')).then(r => r || caches.match('./')))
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

/* ===== 푸시 알림 ===== */
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j.notification || j; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || '태풍FC';
  // 열려 있는 화면(관리자 콘솔·보호자 앱)에 바로 알려 새로고침 없이 반영
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => c.postMessage({ type: 'fctp-push', title, body: d.body || '', url: d.url || '' })));
  // [긴급]·[우천] 머리말은 잠금화면에서도 한눈에 보이게 바꾸고, 사용자가 닫을 때까지 남긴다
  const cat = (title.match(/^\s*\[(긴급|우천)\]\s*/) || []);
  const shown = cat[1] ? (cat[1] === '긴급' ? '🚨 긴급 · ' : '☔ 우천 · ') + title.slice(cat[0].length) : title;
  e.waitUntil(self.registration.showNotification(shown, {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png',
    tag: d.tag || 'fctp', renotify: true, requireInteraction: !!cat[1],
    vibrate: cat[1] ? [300, 120, 300, 120, 300] : [200], data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const same = list.find(c => c.url.split('#')[0].split('?')[0] === target.split('#')[0].split('?')[0]);
    if (same) return same.focus().then(c => (c && c.navigate ? c.navigate(target) : c));
    return self.clients.openWindow(target);
  }));
});
