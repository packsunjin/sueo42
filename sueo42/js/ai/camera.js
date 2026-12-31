// [카메라] 앞 카메라 켜기·끄기. 브라우저 오류를 copy.md 오류 번호(E-03~E-06)로 바꾼다. 영상은 서버로 보내거나 저장하지 않는다(직접 해보기의 '내 동작'은 lab.js 가 메모리에서만 잠깐 녹화).
import { inApp } from "../native.js";

let stream = null;
// (12/23) 켜지는 동안(허용 창·준비 1초쯤)에 화면을 나가거나 탭을 가리면, 늦게 온 카메라는 바로 끄고 CAMERA_OFF 를 돌려준다.
// 두 화면이 거의 같이 켜 달라고 하면 한 번만 켜서 같이 쓴다(전에는 하나가 켜진 채로 남았음)
export const CAMERA_OFF = "off";
let opening = null, stops = 0, wantAt = -1;      // wantAt: 마지막으로 켜 달라고 한 때의 stops

export const isOn = () => !!(stream && stream.getVideoTracks().some((t) => t.readyState === "live"));

// 켜기 전에 확인: 보안 주소(https·localhost)인지, 기능이 있는지
export function precheck() {
  if (!inApp && !globalThis.isSecureContext) return "E-05";      // 설치한 앱은 주소가 앱 안이라 이 검사가 맞지 않음(아이폰) → 아래 기능만 봄
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof WebAssembly !== "object") return "E-06";
  return null;
}

// (12/08) 앱 안 브라우저(카카오톡·인스타그램·네이버·페이스북·라인·밴드 등) — 카메라 요청이 막히거나 허용 창 없이 거절될 수 있음(E-16)
export function isInAppBrowser(ua = (globalThis.navigator && navigator.userAgent) || "") {
  return !inApp && /KAKAOTALK|Instagram|NAVER\(inapp|FBAN|FBAV|FB_IAB|Line\/|BAND\/|DaumApps|everytimeApp|; wv\)/i.test(ua);
}

export function errorCode(err) {
  const name = err && err.name;
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return "E-03";
  if (name === "NotFoundError" || name === "NotReadableError" || name === "DevicesNotFoundError" ||
      name === "TrackStartError" || name === "OverconstrainedError" || name === "AbortError") return "E-04";
  if (name === "TypeError" || name === "NotSupportedError") return "E-06";
  return "E-04";
}

// 켜서 video 요소에 붙인다. 성공하면 null, 실패하면 오류 번호
export async function startCamera(video) {
  const pre = precheck();
  if (pre) return pre;
  const at = wantAt = stops;
  if (!isOn()) {
    const err = await (opening ||= ask().finally(() => { opening = null; }));
    if (at !== stops) return CAMERA_OFF;
    if (err) return err;
  }
  video.muted = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  if (video.srcObject !== stream) video.srcObject = stream;
  try { await video.play(); } catch { /* 자동 재생 막힘 — 화면을 누르면 다시 재생됨 */ }
  if (video.readyState < 2) {
    await new Promise((res) => video.addEventListener("loadeddata", res, { once: true }));
  }
  return at === stops ? null : CAMERA_OFF;
}

async function ask() {
  const get = (video) => navigator.mediaDevices.getUserMedia({ audio: false, video });
  let got;
  try {
    got = await get({ facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } })
      .catch((err) => { if (err && err.name === "OverconstrainedError") return get(true); throw err; });      // 해상도 조건 없이 한 번 더
  } catch (err) { console.warn("카메라 실패:", err && err.name); return errorCode(err); }
  if (wantAt !== stops) { got.getTracks().forEach((t) => t.stop()); return CAMERA_OFF; }      // 이제 쓰는 화면이 없음
  stream = got;
  watch();
  return null;
}

// (12/23) 카메라가 켜져 있으면 내 모습이 화면에 보여야 한다. 안 보이는 채로 20초가 지나면(결과를 오래 볼 때 등) 끈다. 다시 필요한 화면은 스스로 다시 켬
const UNSEEN_OFF_MS = 20000;
let watching = 0;
function watch() {
  let seenAt = Date.now();
  clearInterval(watching);
  watching = setInterval(() => {
    if (!isOn()) { clearInterval(watching); return; }
    if ([...document.querySelectorAll("video")].some((v) => v.srcObject === stream && v.getClientRects().length)) seenAt = Date.now();
    else if (Date.now() - seenAt > UNSEEN_OFF_MS) stopCamera();
  }, 1000);
}

// 직접 해보기 결과 화면의 '내 동작' 다시 보기용(lab.js 가 이 기기 메모리에서만 녹화)
export const getStream = () => stream;

export function stopCamera() {
  stops += 1;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}
