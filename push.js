/* 태풍FC 푸시 알림 공용 모듈 (보호자 앱 · 관리자 콘솔)
 * - Firebase Cloud Messaging 토큰을 받아 Apps Script에 등록합니다.
 * - 공개 설정(firebaseConfig·공개 키)은 Apps Script ?action=config 에서 받습니다(비밀 아님).
 * - 알림 표시는 sw.js 의 push 이벤트가 담당합니다.
 */
(function () {
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.5/';
  var P = {};
  P.platform = function () {
    var u = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'iOS';
    return /Android/.test(u) ? 'Android' : 'PC';
  };
  P.standalone = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
  P.supported = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  /* iPhone·iPad는 홈 화면에 추가한 앱에서만 알림 가능 (iOS 16.4+) */
  P.needsInstall = function () { return P.platform() === 'iOS' && !P.standalone(); };
  P.permission = function () { return 'Notification' in window ? Notification.permission : 'unsupported'; };

  P.config = function (writeUrl) {
    try { var c = JSON.parse(localStorage.getItem('fctp-push-cfg') || 'null'); if (c && Date.now() - c.at < (c.cfg ? 6 * 3600e3 : 120e3)) return Promise.resolve(c.cfg); } catch (e) {}
    return fetch(writeUrl + '?action=config').then(function (r) { return r.json(); }).then(function (j) {
      var cfg = j && j.ok ? j.push : null;
      try { localStorage.setItem('fctp-push-cfg', JSON.stringify({ at: Date.now(), cfg: cfg })); } catch (e) {}
      return cfg;
    }).catch(function () { return null; });
  };
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error('알림 모듈을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.')); };
      document.head.appendChild(s);
    });
  }
  function messaging(cfg) {
    var ready = window.firebase && window.firebase.messaging ? Promise.resolve()
      : load(SDK + 'firebase-app-compat.js').then(function () { return load(SDK + 'firebase-messaging-compat.js'); });
    return ready.then(function () {
      if (!firebase.apps.length) firebase.initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId, messagingSenderId: cfg.messagingSenderId, appId: cfg.appId });
      return firebase.messaging();
    });
  }
  function token(cfg) {
    return navigator.serviceWorker.register('sw.js').then(function (reg) {
      return navigator.serviceWorker.ready.then(function () {
        return messaging(cfg).then(function (m) { return m.getToken({ vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg }); });
      });
    });
  }
  function saved(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  P.token = function (key) { var s = saved(key); return s && P.permission() === 'granted' ? s.token : ''; };
  P.isOn = function (key) { return P.permission() === 'granted' && !!saved(key); };

  /* 반드시 버튼 클릭 안에서 바로 호출 (iPhone은 권한 요청 전에 다른 대기가 있으면 거절됨) */
  P.enable = function (cfg, key, send) {
    if (!cfg) return Promise.reject(new Error('알림이 아직 준비되지 않았습니다.'));
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') { var e = new Error(perm === 'denied' ? 'denied' : 'dismissed'); e.code = perm; throw e; }
      return token(cfg);
    }).then(function (t) {
      if (!t) throw new Error('알림 토큰을 받지 못했습니다.');
      return Promise.resolve(send(t, P.platform())).then(function () {
        localStorage.setItem(key, JSON.stringify({ token: t, at: Date.now() }));
        return t;
      });
    });
  };
  /* 같은 브라우저에서 보호자 앱·관리자 콘솔이 토큰을 함께 씀 → 다른 쪽이 켜져 있으면 토큰은 지우지 않고 등록만 해지 */
  var KEYS = ['fctp-push', 'fctp-push-admin'];
  P.disable = function (cfg, key, send) {
    var s = saved(key);
    var shared = KEYS.some(function (k) { return k !== key && !!saved(k); });
    return (cfg && !shared ? messaging(cfg).then(function (m) { return m.deleteToken(); }).catch(function () {}) : Promise.resolve())
      .then(function () { return s ? send(s.token) : null; })
      .then(function () { localStorage.removeItem(key); });
  };
  /* 켜 둔 기기는 7일마다 토큰을 다시 확인해 등록 갱신 */
  P.refresh = function (cfg, key, send) {
    var s = saved(key);
    if (!cfg || !s || P.permission() !== 'granted' || Date.now() - s.at < 7 * 864e5) return Promise.resolve();
    return token(cfg).then(function (t) {
      return Promise.resolve(send(t, P.platform())).then(function () { localStorage.setItem(key, JSON.stringify({ token: t, at: Date.now() })); });
    }).catch(function () {});
  };
  /* 켜 둔 기기는 열 때마다 현재 토큰으로 등록을 다시 확인 (지워졌거나 바뀐 경우 복구) */
  P.ensure = function (cfg, key, send) {
    var s = saved(key);
    if (!cfg || !s || P.permission() !== 'granted') return Promise.resolve(false);
    return token(cfg).then(function (t) {
      if (!t) return false;
      return Promise.resolve(send(t, P.platform())).then(function () { localStorage.setItem(key, JSON.stringify({ token: t, at: Date.now() })); return true; });
    }).catch(function () { return false; });
  };
  window.FCTPPush = P;
})();
