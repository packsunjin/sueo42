// 설치한 앱에서만 달라지는 것 시험(12/31): window.Capacitor 가 있는 척하고 앱 파일을 불러온다. 웹 쪽 시험은 app-logic.test.mjs.
// 돌리기: node --test tests/native.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP = path.join(ROOT, "sueo42");
const imp = (f) => import(pathToFileURL(path.join(APP, f)).href);
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// ── 폰인 척: 부르는 것을 적어 두고 정해 둔 답을 준다 ──
const calls = [], prefs = new Map(), box = new Map();
let shareAnswer = async () => ({});
const log = (name, ans) => async (arg) => { calls.push([name, arg]); return ans ? ans(arg) : undefined; };
globalThis.Capacitor = {
  isNativePlatform: () => true, getPlatform: () => "android",
  Plugins: {
    Share: { share: log("share", (o) => shareAnswer(o)) },
    Filesystem: { writeFile: log("write", (o) => ({ uri: `file:///cache/${o.path}` })) },
    Clipboard: { write: log("copy") },
    AppTools: { saveImage: log("save"), openSettings: log("settings") },
    App: { getInfo: async () => ({ version: "1.0.0", build: "1" }), minimizeApp: log("leave"), addListener: log("listen") },
    SplashScreen: { hide: log("hide") },
    KeepAwake: { keepAwake: log("awake"), allowSleep: log("sleep") },
    Preferences: { set: log("keep", ({ key, value }) => void prefs.set(key, value)), get: async ({ key }) => ({ value: prefs.has(key) ? prefs.get(key) : null }), remove: log("drop", ({ key }) => void prefs.delete(key)) },
  },
};
globalThis.localStorage = {
  getItem: (k) => (box.has(k) ? box.get(k) : null), setItem: (k, v) => void box.set(k, String(v)), removeItem: (k) => void box.delete(k),
  key: (i) => [...box.keys()][i] ?? null, get length() { return box.size; },
};
globalThis.FileReader = class { readAsDataURL(f) { f.arrayBuffer().then((b) => { this.result = `data:${f.type};base64,${Buffer.from(b).toString("base64")}`; this.onload(); }); } };
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.location = { href: "https://localhost/index.html", protocol: "https:", hostname: "localhost" };

const N = await imp("js/native.js"), { CONFIG } = await imp("config.js"), C = await imp("js/copy.js"), S = await imp("js/share.js");

await test("설치한 앱으로 알아본다(웹에는 window.Capacitor 가 없음)", () => { assert.equal(N.inApp, true); assert.equal(N.platform, "android"); });

await test("AI 파일은 앱에 든 것만 쓴다(밖에서 받지 않음), 화면 부품 파일은 .js 이름", () => {
  assert.equal(CONFIG.AI_SOURCES.length, 1);
  for (const v of Object.values(CONFIG.AI_SOURCES[0])) assert.match(v, /^vendor\//);
  assert.equal(CONFIG.MEDIAPIPE_FILE, "vision_bundle.js");
});

await test("친구에게 보내는 링크는 앱 안 주소가 아니라 웹 주소", async () => {
  assert.equal(S.siteUrl(), "https://sueo42.onrender.com/");
  const Y = await imp("js/data/say.js");
  assert.match(Y.chainUrl([], S.siteUrl()), /^https:\/\/sueo42\.onrender\.com\/say\.html#/);
});

await test("보내기: 폰의 공유 창을 쓴다. 닫으면 '취소', 안 열리면 '못 함'", async () => {
  calls.length = 0;
  assert.equal(await S.sendText("안녕", "제목"), "sent");
  shareAnswer = async () => { throw new Error("Share canceled"); };
  assert.equal(await S.sendText("안녕", "제목"), "cancel");
  shareAnswer = async () => { throw new Error("no app"); };
  assert.equal(await S.sendText("안녕", "제목"), "none");
  shareAnswer = async () => ({});
  assert.equal(calls.filter(([n]) => n === "share").length, 3);
});

await test("그림 보내기: 임시 칸(cache/send)에 적고 그 파일을 넘긴다", async () => {
  calls.length = 0;
  const f = new File([new Uint8Array([71, 73, 70])], "sueo42.gif", { type: "image/gif" });
  assert.equal(await S.sendFile(f, "제목"), "sent");
  const [w, s] = [calls.find(([n]) => n === "write")[1], calls.find(([n]) => n === "share")[1]];
  assert.equal(w.directory, "CACHE"); assert.equal(w.path, "send/sueo42.gif"); assert.equal(Buffer.from(w.data, "base64").toString(), "GIF");
  assert.deepEqual(s.files, ["file:///cache/send/sueo42.gif"]);
  assert.match(read("native/android/app/src/main/res/xml/file_paths.xml"), /<cache-path name="send" path="send\/" \/>/);   // 그 칸만 다른 앱에 넘길 수 있음
});

await test("문구: 앱에서는 '브라우저'·'https'·'인터넷 연결'이 나오지 않는다", () => {
  assert.equal(C.t("R-11"), C.COPY["A-01"]); assert.equal(C.t("Y-21"), C.COPY["A-02"]); assert.equal(C.t("Y-42"), C.COPY["A-02"]);
  for (const id of ["E-03", "E-06", "E-07", "E-11"]) assert.doesNotMatch(C.errorCopy(id).text, /브라우저|사파리|크롬|https/, id);
  assert.ok(C.errorCopy("E-03").buttons.includes(C.COPY["A-08"]));
});

await test("사전 파일: 웹은 모두 사전 사이트에서, 앱은 담아 둔 것이면 앱 안에서", async () => {
  const P = await imp("js/data/packed.js"), W = await imp("js/data/words.js");
  const V = "https://sldict.korean.go.kr/multimedia/multimedia_files/convert/20191004/624421/MOV000244910_700X466.mp4", still = V.replace("_700X466.mp4", "_215X161.jpg");
  assert.equal(P.PACKED.size, 0, "저장소의 목록은 비어 있어야 웹이 사전 사이트에서 부름");
  assert.equal(P.nearest(V), V); assert.equal(W.thumbOf({ video: V }), still); assert.equal(P.nearest(undefined), undefined);
  P.PACKED.add("MOV000244910_215X161.jpg");
  assert.equal(P.nearest(V), V, "영상은 안 담았으면 사전에서"); assert.equal(W.thumbOf({ video: V }), "media/sldict/MOV000244910_215X161.jpg", "그림은 앱 안에서");
  P.PACKED.add("MOV000244910_700X466.mp4");
  assert.equal(P.nearest(V), "media/sldict/MOV000244910_700X466.mp4"); assert.equal(W.thumbOf({ video: P.nearest(V) }), "media/sldict/MOV000244910_215X161.jpg");
  P.PACKED.clear();
});

await test("기록: 두 곳에 적어 두고, 한 곳이 비면 되살린다. 지우면 둘 다 지운다", async () => {
  box.clear(); prefs.clear();
  localStorage.setItem("sueo42-v1", '{"a":1}'); localStorage.setItem("sueo42-sound", "off"); localStorage.setItem("other", "x");
  N.keepRecords(); await new Promise((r) => setTimeout(r, 700));
  const kept = JSON.parse(prefs.get("records")); assert.equal(kept["sueo42-v1"], '{"a":1}'); assert.equal(kept["sueo42-sound"], "off"); assert.ok(!("other" in kept));
  box.clear(); await N.restoreRecords("sueo42-v1");
  assert.equal(localStorage.getItem("sueo42-v1"), '{"a":1}'); assert.equal(localStorage.getItem("sueo42-sound"), "off");
  localStorage.setItem("sueo42-v1", '{"a":2}'); await N.restoreRecords("sueo42-v1");
  assert.equal(localStorage.getItem("sueo42-v1"), '{"a":2}', "남아 있으면 덮어쓰지 않음");
});

await test("화면 안 꺼짐: 켜고 끄기가 짝이 맞는다", async () => {
  calls.length = 0; const off = N.stayAwake(); off();
  assert.deepEqual(calls.map(([n]) => n), ["awake", "sleep"]);
});

// ── 앱에 담는 파일 ──
const { KEEP, forApp, withPacked } = await import(pathToFileURL(path.join(ROOT, "native/scripts/make-www.mjs")).href);
await test("앱에 담는 목록: 있는 파일만, 웹 전용·점검 사진·학습 자료는 없음", () => {
  for (const k of KEEP) assert.ok(fs.existsSync(path.join(APP, k)), k);
  assert.doesNotMatch(KEEP.join(" "), /sw\.js|manifest|say\.html|qa|nosimd|card|training|aihub/i);
});
await test("앱에 든 오픈소스는 모두 라이선스 쪽에 이름과 원문이 있다", async (t) => {
  if (!fs.existsSync(path.join(ROOT, "native/node_modules/@capacitor/core"))) return t.skip("native 에서 npm ci 를 먼저");
  const page = await (await import(pathToFileURL(path.join(ROOT, "native/scripts/licenses.mjs")).href)).licensePage();
  for (const [id, v] of Object.entries(JSON.parse(read("native/package.json")).dependencies)) assert.ok(page.includes(`${id} ${v}`), id);
  for (const w of ["MediaPipe", "TensorFlow.js", "Pretendard", "Outfit", "Permission is hereby granted", "SIL OPEN FONT LICENSE", "Apache License"]) assert.ok(page.includes(w), w);
  assert.ok(!/<script/i.test(page));
});
await test("앱에 담는 목록에 코드가 부르는 파일이 다 있다", () => {
  const inKeep = (f) => KEEP.some((k) => f === k || f.startsWith(k + "/"));
  const html = forApp(read("sueo42/index.html"));
  const used = new Set([...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]));
  for (const v of Object.values(CONFIG.AI_SOURCES[0])) if (v !== CONFIG.AI_SOURCES[0].MEDIAPIPE_DIR) used.add(v);
  for (const f of [CONFIG.MODEL_URL, CONFIG.MODEL_LABELS_URL, CONFIG.WORDS_CSV_URL, `${CONFIG.AI_SOURCES[0].MEDIAPIPE_DIR}/wasm/vision_wasm_internal.wasm`]) used.add(f);
  for (const m of read("sueo42/css/font.css").matchAll(/url\("?\.\.\/(vendor[^")]+)/g)) used.add(m[1]);
  assert.ok(used.size > 60);
  for (const f of used) assert.ok(inKeep(f), f);
  assert.doesNotMatch(html, /og:image|rel="manifest"|apple-touch-icon/);
});
await test("앱에 담는 사전 그림: 앱이 부르는 것이 다 있고, 남는 것이 없고, 진짜 그림·영상이다. 영상은 저장소에 없으므로 만드는 명령이 먼저 받는다", async () => {
  const G = await import(pathToFileURL(path.join(ROOT, "native/scripts/get-media.mjs")).href);
  const want = await G.wanted(), have = fs.readdirSync(G.MEDIA).filter((n) => n !== "README.md");
  assert.deepEqual([...want.keys()].filter((n) => !have.includes(n) && !n.endsWith(".mp4")), [], "빠진 그림(node native/scripts/get-media.mjs)");
  const run = JSON.parse(read("native/package.json")).scripts;
  assert.match(run.www, /^node scripts\/get-media\.mjs && node scripts\/make-www\.mjs$/);
  for (const k of ["sync", "android", "android:store", "ios"]) assert.match(run[k], /^npm run www && /, k);
  assert.deepEqual(have.filter((n) => !want.has(n)), [], "안 쓰는 것");
  for (const n of have) {
    const head = fs.readFileSync(path.join(G.MEDIA, n)).subarray(0, 8);
    assert.ok(n.endsWith(".mp4") ? head.subarray(4).toString("latin1") === "ftyp" : head[0] === 0xff && head[1] === 0xd8, n);
  }
  const js = withPacked(read("sueo42/js/data/packed.js"), have), made = await import(`data:text/javascript,${encodeURIComponent(js)}`);
  assert.equal(made.PACKED.size, have.length);
});
await test("앱 주소는 바꾸지 않는다(바꾸면 깔아 둔 사람의 기록이 사라짐)", () => {
  const c = JSON.parse(read("native/capacitor.config.json"));
  assert.equal(c.appId, "com.sueo42.app"); assert.equal(c.server.androidScheme, "https"); assert.equal(c.server.iosScheme, "capacitor"); assert.equal(c.server.hostname, "localhost");
  assert.ok(!c.server.url, "바깥 주소를 여는 껍데기가 아님");
});
await test("안드로이드 권한은 넷뿐(인터넷·연결됐는지 보기·카메라·진동), 백업 안 함", () => {
  const m = read("native/android/app/src/main/AndroidManifest.xml");
  assert.deepEqual([...m.matchAll(/uses-permission android:name="android\.permission\.(\w+)"/g)].map((x) => x[1]).sort(), ["ACCESS_NETWORK_STATE", "CAMERA", "INTERNET", "VIBRATE"]);
  assert.match(m, /android:allowBackup="false"/); assert.match(m, /camera\.any" android:required="false"/);
});
await test("시계·막대 자리를 쓰는 화면에서는 높이 조건을 그만큼 올린다(가로 화면용은 그대로)", async () => {
  const { raiseHeights } = await imp("js/util.js");
  assert.equal(raiseHeights("(max-height: 739px) and (max-width: 599px)", 72), "(max-height: 811px) and (max-width: 599px)");
  assert.equal(raiseHeights("(min-height: 601px) and (max-height: 650.5px)", 24), "(min-height: 625px) and (max-height: 674.5px)");
  assert.equal(raiseHeights("(orientation: landscape) and (max-height: 500px)", 72), "(orientation: landscape) and (max-height: 500px)");
  assert.equal(raiseHeights("(max-width: 374px)", 72), "(max-width: 374px)");
});
await test("화면 높이의 몇 % 로 정한 크기는 --svh 로만 쓴다(그냥 svh 로 쓰면 앱에서 시계·막대 자리만큼 커져 화면이 밀림)", () => {
  for (const f of ["app", "talk", "screens"]) {
    const css = read(`sueo42/css/${f}.css`).replace(/\/\*[\s\S]*?\*\//g, "");
    assert.deepEqual([...css.matchAll(/(?<![\w.-])([\d.]+)svh/g)].map((m) => m[1]).filter((n) => !["100", "1"].includes(n)), [], f);
  }
});
await test("버튼 안의 그림 칸은 오래된 크롬(132 이하)에서도 버튼 너비만큼 늘어난다", () => {
  assert.match(read("sueo42/css/app.css"), /^button \{[^}]*align-items: normal;[^}]*\}/m);      // 그 브라우저들은 버튼만 기본값이 flex-start
});
await test("안드로이드: 시작 그림이 떠 있을 때도 시계가 보이고, 화면을 그리는 프로세스가 꺼져도 앱은 다시 열린다", () => {
  const styles = read("native/android/app/src/main/res/values/styles.xml");
  const launch = styles.slice(styles.indexOf("AppTheme.NoActionBarLaunch"));
  for (const bar of ["windowLightStatusBar", "windowLightNavigationBar"]) assert.match(launch, new RegExp(`android:${bar}"[^>]*>true<`));
  const main = read("native/android/app/src/main/java/com/sueo42/app/MainActivity.java");
  assert.match(main, /onRenderProcessGone[\s\S]*return reopen\(\)/);
  assert.match(main, /recreate\(\)/);
});
