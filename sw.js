/* 뭉치 비서실 — 오프라인 껍데기 캐시.
   암호문(index.html)과 정적 자산만 캐시한다. 복호화는 기기에서만 일어난다.
   CACHE 이름과 자산 파일명은 build.py 가 빌드마다 갱신한다(해시). */
const CACHE = 'mungchi-room-20261208213120';
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/icon-180.e7f299fd.png",
  "./assets/icon-192.6c3edbd8.png",
  "./assets/office-720.5a87c616.jpg",
  "./assets/office-1200.615d3d5a.jpg"
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // 영상(.mp4)은 서비스워커가 가로채지 않는다.
  // iOS Safari 는 Range 요청으로 재생하는데 Cache API 응답은 206 부분 응답을 제대로 못 돌려준다.
  // 파일명에 내용 해시가 붙으므로 브라우저 HTTP 캐시만으로도 충분하다.
  if (/\.mp4$/i.test(url.pathname) || req.headers.get('range')) return;

  // 문서는 네트워크 우선(최신 빌드 반영), 실패하면 캐시
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || Response.error()))
    );
    return;
  }

  // 자산은 캐시 우선 (파일명에 내용 해시가 붙으므로 오래된 파일이 남지 않는다)
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => Response.error()))
  );
});
