// [스토어 그림 찍기] 스토어에 낼 폰 화면 8장(1080×2340)과 대표 그림(1024×500)을 native/store/ 에 다시 만든다.
// 화면을 고쳤으면: npm run www 다음에  NODE_PATH=$(npm root -g) node scripts/store-pictures.cjs   (Playwright 가 있는 컴퓨터, 인터넷 필요)
// 앱 안과 같은 조건(시계 자리 여백, 앱에만 있는 화면)으로 native/www 를 열고, 1단계를 배운 사람의 기록을 넣는다. 사전 영상은 출처 줄과 함께 그대로 찍는다.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const HERE = path.resolve(__dirname, ".."), WWW = path.join(HERE, "www"), WEB = path.resolve(HERE, "../sueo42"), OUT = path.join(HERE, "store");
const TYPE = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".csv": "text/csv", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp4": "video/mp4" };

// 폴더 하나를 https://localhost 로 내준다(영상은 조각 요청에도 답함)
const serve = (root, first) => async (r) => {
  const u = new URL(r.request().url());
  if (u.origin !== "https://localhost") return r.continue();
  const file = u.pathname === "/" ? first : path.join(root, decodeURIComponent(u.pathname));
  if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: "" });
  const body = fs.readFileSync(file), headers = { "content-type": TYPE[path.extname(file)] || "application/octet-stream" };
  const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || "");
  if (!m) return r.fulfill({ status: 200, headers, body });
  const a = +m[1], z = m[2] ? +m[2] : body.length - 1;
  return r.fulfill({ status: 206, headers: { ...headers, "accept-ranges": "bytes", "content-range": `bytes ${a}-${z}/${body.length}` }, body: body.subarray(a, z + 1) });
};

// 앱 껍데기 흉내: 화면을 그리는 데 필요한 만큼만
function shell(state) {
  const box = {};
  localStorage.setItem("sueo42-v1", JSON.stringify(state));
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    App: { getInfo: async () => ({ version: "1.0.0" }), addListener: async () => ({ remove() {} }) }, SplashScreen: { hide: async () => {} },
    KeepAwake: { keepAwake: async () => {}, allowSleep: async () => {} }, TextToSpeech: { getSupportedVoices: async () => ({ voices: [{ lang: "ko-KR", localService: true }] }) },
    Preferences: { get: async ({ key }) => ({ value: box[key] ?? null }), set: async ({ key, value }) => { box[key] = value; }, remove: async ({ key }) => { delete box[key]; } } } };
}

(async () => {
  const day = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString("sv");
  const words = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, { quiz: 2, lab: 1 }]));
  const state = { version: 1, words, labTries: 6, quizRounds: 2, days: [day(2), day(1), day(0)], badges: {}, scenes: { movie: day(1) }, cameraIntroSeen: true };
  const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const c = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await c.route("**/*", serve(WWW, path.join(WWW, "index.html"))); await c.addInitScript(shell, state);
  const p = await c.newPage(), cdp = await c.newCDPSession(p);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 28, topMax: 28, bottom: 0, bottomMax: 0 } });
  let i = 0;
  // at: 큰 영상이 이만큼(초) 나온 때에 찍음(가만히 서 있는 첫 장면 말고 수어를 하는 순간). 0 이면 영상이 없는 화면
  const take = async (address, at, act) => {
    await p.goto("https://localhost/#" + address); await p.waitForTimeout(900); if (act) await act();
    await p.evaluate(() => document.fonts.ready);
    if (at) await p.waitForFunction((t) => [...document.querySelectorAll("video")].some((v) => v.offsetWidth > 200 && v.currentTime >= t), at, { timeout: 30000, polling: 50 }); else await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(OUT, `play-${++i}.png`) }); console.log(`play-${i}.png`, address);
  };
  await take("/", 2.7);                                                                         // 홈: 상대가 말을 걸어요
  await take("/talk/scene/counter", 1.7, () => p.getByText("바로 보기").first().click());         // 상황 대화
  await take("/talk/meet", 0, () => p.locator("textarea").first().fill("천천히 말해 주세요"));     // 마주 보고 대화하기
  await take("/lesson/2a", 1.9);                                                                // 수업
  await take("/talk/send", 0);                                                                  // 수어 보내기
  await take("/lab", 0);                                                                        // 직접 해보기
  await take("/word/1", 1.9);                                                                   // 단어
  await take("/talk", 0);                                                                       // 대화 탭
  await c.close();

  const f = await b.newPage({ viewport: { width: 1024, height: 500 } });
  await f.route("**/*", serve(WEB, path.join(OUT, "feature.html"))); await f.goto("https://localhost/");
  await f.evaluate(() => document.fonts.ready); await f.waitForTimeout(200); await f.screenshot({ path: path.join(OUT, "feature-1024x500.png") }); console.log("feature-1024x500.png");
  await b.close();
})();
