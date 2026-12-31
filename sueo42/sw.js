// [오프라인 저장] (11/24, 사장: 대회장 인터넷이 끊겨도 돌아가게) 서비스 워커. 한 번 인터넷으로 열어 두면 앱·AI 가 인터넷 없이도 돌아간다.
// - 앱 파일(화면·CSS·단어 목록 등): 인터넷 먼저(4초 안에 안 오면 저장본). 고친 내용은 인터넷이 될 때 바로 반영
// - vendor/(AI 라이브러리·글꼴, 폴더 이름에 버전이 있어 안 바뀜): 저장본 먼저, 없으면 받아서 저장
// - model/(단어 순위 모델): 다시 학습하면 같은 이름으로 바뀌므로 앱 파일처럼 인터넷 먼저
// - 사전 그림(국립국어원 썸네일): 저장본 먼저
// - 사전 영상(mp4, 12/07 사장: 오프라인에서도 나오게): 국립국어원 사이트는 다른 곳에서 영상을 저장해 가지 못하게 되어 있어서,
//   같은 영상을 고치지 않고 그대로 복사해 둔 media/sldict/ 를 쓴다. 처음 볼 때(인터넷) 복사본을 받아 이 기기에 저장
//   → 다음부터는(인터넷이 없어도) 저장본. 영상 재생은 부분 요청(Range)이라 필요한 부분만 잘라서 돌려준다
// - (12/09, Render 월 전송량 5GB 아끼기) 무거운 AI 파일은 공개 CDN(jsDelivr·구글)에서, 사전 영상 복사본은 jsDelivr(이 저장소의 같은 파일)에서
//   먼저 받고, 안 되면 앱 사이트(vendor/·media/sldict/)에서 받는다. 저장 위치·방식은 그대로
// - 이 기기 안에만 저장. 다른 곳으로 보내는 것 없음. 카메라 영상은 여기를 지나지 않음
const VERSION = "sueo42-2026-12-27a";
const APP = `${VERSION}-app`, ASSET = `${VERSION}-asset`, THUMB = `${VERSION}-thumb`;
const NET_TIMEOUT_MS = 4000, CDN_STALL_MS = 5000, SITE_STALL_MS = 20000;
const VIDEO = "sueo42-dict-video-v1";   // 사전 영상 저장본: 버전이 바뀌어도 다시 받지 않게 이름 고정(영상은 그대로라서)

// 설치할 때: index.html 이 미리 받는 파일(모듈·CSS·글꼴·로고) 전부 + 단어 목록. 첫 방문에 이미 받은 파일도 오프라인에서 쓰이게
const BASE = ["./", "index.html", "say.html", "privacy.html", "data/words.csv", "img/logo-full.png", "img/logo-mark.png", "manifest.webmanifest", "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png", "model/model.json", "model/group1-shard1of1.bin", "model/labels.json",
  "js/ai/hand-worker.js", "js/ai/figure-worker.js"];      // 손 찾는 일꾼: index.html 에 없는 파일이라 따로 적음
// 직접 해보기 AI(config.js 의 주소와 같아야 함). 첫 방문에는 이 파일들을 받기 시작할 때 아직 서비스 워커가 화면을 맡지 않아서
// 저장이 안 될 수 있으므로 설치할 때 직접 받아 둔다(앱이 미리 준비하며 받는 파일이라 브라우저 캐시에서 와서 두 번 받지 않음). 데이터 절약이면 건너뜀
// (12/09) config.js AI_SOURCES 첫 번째(CDN)와 같은 주소
const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const AI = [
  "https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js",
  `${MP}/vision_bundle.mjs`,
  `${MP}/wasm/vision_wasm_internal.js`,
  `${MP}/wasm/vision_wasm_internal.wasm`,
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
];
const isAiCdn = (url) => (url.hostname === "cdn.jsdelivr.net" && (url.pathname.startsWith("/npm/@mediapipe/tasks-vision@0.10.14/") || url.pathname.startsWith("/npm/@tensorflow/tfjs@4.22.0/")))
  || (url.hostname === "storage.googleapis.com" && url.pathname.startsWith("/mediapipe-models/"));
// 사전 영상 복사본의 CDN 주소: 이 저장소(공개)의 커밋 b217c58 에 들어 있는 같은 파일(12/09 바이트 비교함)
const VIDEO_CDN = "https://cdn.jsdelivr.net/gh/packsunjin/sueo42@b217c5859159f58efd392dd8c6b31a9fb5183225/sueo42/media/sldict/";
self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    const app = await caches.open(APP);
    let list = BASE.slice();
    try {
      const html = await (await fetch("index.html", { cache: "no-cache" })).text();
      for (const m of html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"/g)) if (!/^https?:/.test(m[1])) list.push(m[1]);
    } catch (e) { /* 목록을 못 읽으면 기본만 */ }
    list = [...new Set(list)];
    const saveData = self.navigator && self.navigator.connection && self.navigator.connection.saveData;
    if (!saveData) list.push(...AI);
    list = [...new Set(list)];
    const assets = list.filter((u) => u.includes("vendor/") || /^https:/.test(u));
    await Promise.all([
      Promise.all(list.filter((u) => !assets.includes(u)).map((u) => app.add(u).catch(() => {}))),
      caches.open(ASSET).then((c) => Promise.all(assets.map((u) => c.add(u).catch(() => {})))),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION) && k !== VIDEO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// (12/22) 복사본이 있는 앱 단어 42개의 영상 번호만 여기서 맡는다(words.csv·media/sldict 와 같은지 시험이 봄).
// 그 밖의 사전 영상(대화 문장·지문자·숫자·추가 단어)은 복사본이 없으므로 손대지 않고 사전 사이트로 바로 보낸다
const DICT_COPIES = new Set("000234643 000235261 000236158 000236222 000236772 000237322 000240437 000241390 000241968 000242040 000246514 000248334 000249438 000249452 000249484 000249486 000249602 000250265 000250731 000251527 000252603 000253037 000253623 000254088 000254997 000255212 000255291 000255598 000256303 000256441 000257295 000257698 000257966 000257974 000258455 000258529 000259166 000259382 000260406 000360016 000360081 000360709".split(" "));
const isDictVideo = (url) => url.hostname === "sldict.korean.go.kr" && DICT_COPIES.has((/\/MOV(\d+)_700X466\.mp4$/.exec(url.pathname) || [])[1]);
const localCopy = (url) => new URL(`media/sldict/${url.pathname.split("/").pop()}`, self.registration.scope).href;
const isThumb = (url) => url.hostname === "sldict.korean.go.kr" && (/_215X161\.jpg$/.test(url.pathname) || /\/IMG\d+_700X466\.jpg$/.test(url.pathname));   // 작은 그림 + 지문자·숫자 사진(약 11KB)

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (isDictVideo(url)) { ev.respondWith(dictVideo(ev, req, url)); return; }
  if (req.headers.has("range")) return;     // 그 밖의 부분 요청은 건드리지 않음
  if (isThumb(url)) { ev.respondWith(cacheFirst(req, THUMB)); return; }
  if (isAiCdn(url)) { ev.respondWith(cacheFirst(req, ASSET)); return; }   // (12/09) CDN 의 AI 파일: 저장본 먼저
  if (url.origin !== self.location.origin) return;                   // 다른 사이트는 그대로
  if (/\.(mp4|webm)$/.test(url.pathname)) return;
  const path = url.pathname;
  if (path.includes("/vendor/")) ev.respondWith(cacheFirst(req, ASSET));   // model/ 은 다시 학습하면 같은 이름으로 바뀌므로 인터넷 먼저(아래)
  else ev.respondWith(networkFirst(req, APP));
});

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") cache.put(req, res.clone()).catch(() => {});
  return res;
}

// 인터넷 먼저: 4초 안에 정상 응답이 오면 그것(저장도 새로), 늦거나 오류 응답이면 저장본, 저장본도 없으면 인터넷 응답을 그대로
// (12/09) 사이트가 멈춰 오류 페이지(500번대 등)를 돌려줘도, 한 번 열어 둔 기기는 저장본으로 열리게 — 정상(ok)일 때만 바로 씀
async function networkFirst(req, name) {
  const cache = await caches.open(name);
  const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()).catch(() => {}); return res; });
  const first = await Promise.race([net.catch(() => null), new Promise((r) => setTimeout(r, NET_TIMEOUT_MS, "late"))]);
  if (first && first !== "late" && first.ok) return first;
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await net.catch(() => null);
  if (res && res.ok) return res;
  if (req.mode === "navigate") { const home = await cache.match("index.html"); if (home) return home; }
  return res || Response.error();
}

// 사전 영상: 저장본(복사본)이 있으면 그것을, 없으면 복사본을 받아 저장하고 잘라서 돌려줌
// (사전 사이트 영상을 서비스 워커가 대신 받아 넘기면 브라우저가 부분 요청을 거부해서 재생이 안 됨 → 같은 영상의 복사본을 씀)
// (12/09) CDN 복사본 먼저(앱 사이트 전송량 아끼기), 안 되면 앱 사이트 복사본. 저장은 앱 사이트 주소 이름으로
// (12/22) 브라우저가 영상 하나를 여러 조각으로 달라고 해도 받는 것은 한 번만(loading). CDN 이 멈추면(5초 동안 한 조각도 안 옴) 앱 사이트 복사본으로
const loading = new Map();      // 저장 이름 → 받는 중인 영상(ArrayBuffer 또는 null)
async function dictVideo(ev, req, url) {
  const cache = await caches.open(VIDEO);
  const key = localCopy(url);
  const hit = await cache.match(key);
  if (hit) return sliceRange(req, await hit.arrayBuffer());
  if (!loading.has(key)) {
    const got = (async () => (await download(VIDEO_CDN + url.pathname.split("/").pop(), CDN_STALL_MS)) || download(key, SITE_STALL_MS))();
    loading.set(key, got);
    ev.waitUntil(got.then((buf) => buf && cache.put(key, new Response(buf, { headers: { "Content-Type": "video/mp4", "Content-Length": String(buf.byteLength) } })))
      .catch(() => {}).then(() => loading.delete(key)));
  }
  const buf = await loading.get(key);
  return buf ? sliceRange(req, buf) : Response.error();   // 인터넷도 저장본도 없음 → 화면이 '사전에서 보기' 안내를 띄움
}

// 끝까지 받음. stall 동안 아무것도 안 오거나 오류면 null
async function download(url, stall) {
  const ctl = new AbortController();
  let timer = 0;
  const beat = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), stall); };
  try {
    beat();
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) return null;
    const parts = [], reader = res.body.getReader();
    for (;;) {
      beat();
      const { done, value } = await reader.read();
      if (done) return await new Blob(parts).arrayBuffer();
      parts.push(value);
    }
  } catch (e) { return null; } finally { clearTimeout(timer); }
}

// 영상 부분 요청(Range: bytes=시작-끝)에 맞춰 저장본에서 그 부분만 돌려줌(영상 내용은 그대로)
function sliceRange(req, buf) {
  const size = buf.byteLength;
  const base = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes" };
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  if (!m || (m[1] === "" && m[2] === "")) return new Response(buf, { status: 200, headers: { ...base, "Content-Length": String(size) } });
  let start, end;
  if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), { status: 206,
    headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
}
