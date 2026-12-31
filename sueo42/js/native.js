// [앱 안에서] (12/31, 사장: "앱으로 못 만들어? 둘 다 되게") 같은 코드로 웹과 설치하는 앱(안드로이드·아이폰, 저장소의 native/)을 함께 만든다.
// 앱 껍데기(Capacitor)가 화면을 띄우기 전에 window.Capacitor 를 넣어 준다 → 있으면 앱, 없으면 웹. 웹에서는 여기 것이 아무 일도 하지 않는다.
// 앱에는 화면·AI·앱 단어 42개의 영상이 들어 있고, 보내기·그림 저장·소리로 읽기·뒤로 버튼은 폰의 것을 쓴다(앱 안의 화면에는 브라우저의 그 기능이 없음).
const cap = globalThis.Capacitor;
export const inApp = !!(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
export const platform = inApp ? cap.getPlatform() : "web";      // "android" | "ios" | "web"
const plug = (name) => (inApp && cap.Plugins && cap.Plugins[name]) || null;
const quiet = (p) => Promise.resolve(p).catch(() => {});

// ── 보내기(share.js 가 부름). 돌려주는 값은 share.js 와 같음: "sent" | "cancel" | "none" ──
export async function shareOut(options) {
  try { await plug("Share").share(options); return "sent"; }
  catch (e) { return /cancel/i.test((e && e.message) || "") ? "cancel" : "none"; }
}
const base64 = (file) => new Promise((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1]);
  r.onerror = () => no(r.error);
  r.readAsDataURL(file);
});
// 파일은 앱의 임시 칸에 한 번 적어 두어야 다른 앱에 넘길 수 있다. 같은 이름으로 덮어써서 쌓이지 않는다
export async function shareFile(file, dialogTitle) {
  try {
    const { uri } = await plug("Filesystem").writeFile({ path: `send/${file.name}`, data: await base64(file), directory: "CACHE", recursive: true });
    return shareOut({ files: [uri], dialogTitle });
  } catch { return "none"; }
}
export const copyOut = (text) => plug("Clipboard").write({ string: text });
// 그림을 사진첩에: 안드로이드 앱만(아이폰은 공유 창 안에 '이미지 저장'이 있음)
// 안드로이드 8·9 는 저장 공간 전체를 보는 권한이 있어야 해서 버튼을 안 보인다(공유 창으로 보내면 됨)
export const canKeepPicture = platform === "android" && !/Android [89]\b/.test(navigator.userAgent);
export async function keepPicture(file) {
  try { await plug("AppTools").saveImage({ name: file.name, type: file.type, data: await base64(file) }); return true; } catch { return false; }
}

// ── 소리로 읽기(speech.js): 안드로이드 앱 안의 화면에는 브라우저의 읽기 기능이 없어 폰의 것을 쓴다(아이폰은 웹과 같은 길) ──
export const phoneVoice = () => (platform === "android" ? plug("TextToSpeech") : null);

// ── 폰의 뒤로 버튼(안드로이드) · 설정 열기 · 시작 그림 · 앱 버전 ──
export function onBackButton(fn) { const a = plug("App"); if (a) quiet(a.addListener("backButton", fn)); }
export function leaveApp() { const a = plug("App"); if (a) quiet(a.minimizeApp()); }
export function openSettings() { if (platform === "ios") location.href = "app-settings:"; else quiet(plug("AppTools") && plug("AppTools").openSettings()); }
export function hideSplash() { const s = plug("SplashScreen"); if (s) quiet(s.hide()); }
export async function appVersion() { const i = await plug("App").getInfo(); return `${i.version} (${i.build})`; }

// ── 화면이 저절로 꺼지지 않게(마주 보고 이야기하거나 폰을 세워 두고 손만으로 할 때). 돌려주는 함수를 부르면 풀린다 ──
export function stayAwake() {
  const k = plug("KeepAwake");
  if (k) { quiet(k.keepAwake()); return () => quiet(k.allowSleep()); }
  let lock = null, over = false;
  const on = async () => {
    try {
      if (over || document.hidden || !navigator.wakeLock) return;
      const got = await navigator.wakeLock.request("screen");
      if (over) got.release().catch(() => {}); else lock = got;
    } catch { /* 안 되는 브라우저면 그냥 */ }
  };
  on();
  document.addEventListener("visibilitychange", on);      // 탭을 가리면 풀리므로 돌아오면 다시
  return () => { over = true; document.removeEventListener("visibilitychange", on); if (lock) lock.release().catch(() => {}); };
}

// ── 기록 지키기: 폰의 저장 공간이 모자라면 앱 안의 화면 저장소(localStorage)가 비워질 수 있다(아이폰) ──
// 같은 기록을 앱 저장소에도 적어 두고, 켰을 때 기록이 비어 있으면 되살린다. 이 기기 밖으로는 나가지 않는다
const MINE = /^sueo42/;
let later = 0;
function keepNow() {
  const p = plug("Preferences"), all = {};
  if (!p) return;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (MINE.test(k)) all[k] = localStorage.getItem(k); } } catch { return; }
  quiet(p.set({ key: "records", value: JSON.stringify(all) }));
}
export function keepRecords() { if (inApp) { clearTimeout(later); later = setTimeout(keepNow, 400); } }
export async function restoreRecords(mainKey) {
  const p = plug("Preferences");
  if (!p) return;
  document.addEventListener("visibilitychange", () => { if (document.hidden) { clearTimeout(later); keepNow(); } });
  try {
    if (localStorage.getItem(mainKey) != null) return;
    const { value } = await Promise.race([p.get({ key: "records" }), new Promise((ok) => { setTimeout(ok, 1500, {}); })]);      // 못 읽어도 앱은 열리게
    for (const [k, v] of Object.entries(JSON.parse(value || "{}"))) if (MINE.test(k) && typeof v === "string") localStorage.setItem(k, v);
  } catch { /* 못 되살리면 빈 기록으로 */ }
}
