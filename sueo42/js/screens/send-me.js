// [내가 직접 해서 보내기 #/talk/send/me] (12/24) 카메라 앞에서 한 수어를 점과 선으로 된 움직이는 그림(GIF)으로 바꿔 친구에게 보낸다. ?w=사전 번호 면 그 사전 영상을 보면서 한다.
// 카메라 장면은 이 기기 메모리에만 잠깐 두고, 점을 찾자마자 버린다. 그림도 화면을 나가거나 다시 하면 지운다. 나가는 것은 사람이 [친구에게 보내기]를 누른 그림뿐.
// 점수·순위·맞고 틀림 없음. 못 찾은 손은 짐작해서 그리지 않고 그대로 보여 주고, 보낼지는 사람이 보고 정한다.
import { h } from "../util.js";
import { t, btn } from "../copy.js";
import { header, button, errorBox, toast, icon } from "../ui.js";
import { back } from "../router.js";
import { signOf } from "../data/say.js";
import { enterCam, leaveCam, openCam, camParts, screen, initCamera, begin, floatingDict } from "./lab.js";
import { touchOn } from "./touchless.js";
import { createReader } from "../ai/figure-read.js";
import { SIZE, PALETTE, createPainter, trimmed, steady, placeOf } from "../ai/figure.js";
import { encodeGif } from "../gif.js";
import { sendFile, canSendFile } from "../share.js";
import { inApp, canKeepPicture, keepPicture } from "../native.js";

const STEP_MS = 1000 / 12;        // 1초에 12장
const PRE_MS = 700;               // 손을 올려 시작할 때, 올리기 직전 이만큼도 함께
const FREE_SEC = 5;               // 정해진 말이 없을 때 [동작 시작]으로 담는 시간
const SIDE = 640;                 // 장면의 긴 쪽 크기(카메라가 더 크게 주면 줄임)
const HOLD_MS = 600;              // 되풀이되는 그림의 끝에서 잠깐 멈춤

export function renderSendMe(el, { query = {} } = {}) {
  const word = query.w ? signOf(query.w) : null;
  const c = enterCam(el, { cls: "send-me", word, shots: [], reader: createReader(), grab, show: showCam, onFrames: showTurning, onIntroBack: leaveScreen });
  openCam();
  const leave = leaveCam(c);
  return () => { c.reader.close(); dropShots(c); dropPicture(c); leave(); };
}
const leaveScreen = () => back("/talk/send");

// ── 카메라 앞 ──
function showCam(c) {
  c.reader.stop(); dropShots(c); dropPicture(c);
  const parts = camParts(), float = c.word && c.word.video ? floatingDict(c.word) : null;
  const startBtn = button(btn("L-15"), () => begin(), { kind: "primary", cls: "btn-big", disabled: true });
  const line = h("p", { class: "muted practice-hint" });
  Object.assign(c, parts, { frames: [], startBtn, dict: float ? float.dict : { duration: () => FREE_SEC, pause() {} },
    hint: () => { line.textContent = touchOn() ? t(float ? "F-10" : "Y-34") : float ? t("L-14") : t("Y-35", { n: FREE_SEC }); } });
  c.hint();
  screen("practice", [header(t("Y-04"), { onBack: leaveScreen }), parts.stage, float ? float.dictBar : null, parts.notice, line, h("p", { class: "muted small send-safe" }, t("Y-41")), h("div", { class: "bottom-actions" }, startBtn)]);
  if (float) float.place(parts.stage);
  initCamera();
  c.reader.load().catch(() => {});       // 준비하는 동안 미리. 안 되면 아래에서 다시 해 보고 알림
}

// 새 카메라 장면이 올 때마다(lab.js): 1초에 12장만 모은다. 기록 전에는 올리기 직전 것만 남기고 버림
function grab(c, video, now) {
  if (c.mode !== "practice" && c.mode !== "recording") return;
  const list = c.shots, last = list[list.length - 1];
  if (last && now - last.t < STEP_MS * 0.9) return;
  if (last && now - last.t > 1500) dropShots(c);      // 3·2·1 을 세는 동안 비었으면 새로 시작
  const k = Math.min(1, SIDE / Math.max(video.videoWidth, video.videoHeight)), width = Math.round(video.videoWidth * k), height = Math.round(video.videoHeight * k);
  const bmp = k < 1 ? createImageBitmap(video, { resizeWidth: width, resizeHeight: height }).catch(() => createImageBitmap(video)) : createImageBitmap(video);
  bmp.catch(() => {});
  list.push({ t: now, width, height, bmp });
  if (c.mode === "practice") while (now - list[0].t > PRE_MS) drop(list.shift());
}
const drop = (shot) => { shot.bmp.then((b) => b.close(), () => {}); };
function dropShots(c) { c.shots.splice(0).forEach(drop); }
function dropPicture(c) { if (c.picture) URL.revokeObjectURL(c.picture.url); c.picture = null; }

// ── 점을 찾아 그림으로 ──
const pause = () => new Promise((r) => { setTimeout(r, 0); });
async function showTurning(c) {
  const shots = c.shots.splice(0);
  const canvas = h("canvas", { width: SIZE, height: SIZE, "aria-hidden": "true" }), fill = h("i"), body = h("div", { class: "turning" }, h("p", { role: "status" }, t("Y-36")), h("span", { class: "turn-bar" }, fill));
  screen("turning", [header(t("Y-04"), { onBack: leaveScreen }), h("div", { class: "me-picture" }, canvas), body]);
  const live = () => c.mode === "turning" && c.el.isConnected;
  const stop = (id, label) => { if (live()) body.replaceChildren(errorBox(id, { [btn(label)]: () => showCam(c) })); };
  const paint = createPainter(), g = canvas.getContext("2d"), image = g.createImageData(SIZE, SIZE);
  const whole = (f) => { const s = SIZE / Math.max(f.width, f.height); return { s, x: (SIZE - f.width * s) / 2, y: (SIZE - f.height * s) / 2 }; };
  let frames;
  try {
    frames = await c.reader.read(shots, (f, i) => {
      fill.style.width = `${((i + 1) / shots.length) * 100}%`;
      const px = paint(f, whole(f));
      for (let n = 0, k = 0; n < px.length; n++, k += 4) { const p = PALETTE[px[n]]; image.data[k] = p[0]; image.data[k + 1] = p[1]; image.data[k + 2] = p[2]; image.data[k + 3] = 255; }
      g.putImageData(image, 0, 0);
    });
  } catch (e) { console.warn("점 찾기 실패:", e && e.message); stop("E-07", "C-11"); return; }
  if (!frames || !live()) return;
  const kept = steady(trimmed(frames)), at = kept.length > 2 ? placeOf(kept) : null;
  if (!at) { stop("E-17", "L-31"); return; }
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    out.push({ px: paint(kept[i], at), ms: i + 1 < kept.length ? kept[i + 1].t - kept[i].t : HOLD_MS });
    if (i % 6 === 5) await pause();
  }
  const file = new File([encodeGif({ width: SIZE, height: SIZE, palette: PALETTE, frames: out })], "sueo42.gif", { type: "image/gif" });
  if (live()) showPicture(c, file);
}

// ── 보고 보내기 ──
function showPicture(c, file) {
  c.picture = { file, url: URL.createObjectURL(file) };
  const can = canSendFile(file);
  // 설치한 앱: 안드로이드는 사진첩에 저장, 아이폰은 공유 창 안에 '이미지 저장'이 있어 단추를 따로 두지 않음
  const save = (kind) => (!inApp ? h("a", { class: kind, href: c.picture.url, download: file.name }, btn("Y-39"))
    : canKeepPicture ? h("button", { class: kind, type: "button", onclick: async () => toast(t((await keepPicture(file)) ? "A-03" : "A-04")) }, btn("Y-39")) : null);
  const again = button(btn("Y-40"), () => showCam(c), { kind: "secondary" });
  screen("picture", [
    header(t("Y-37"), { onBack: leaveScreen }),
    h("div", { class: "me-picture" }, h("img", { src: c.picture.url, width: SIZE, height: SIZE, alt: t("Y-43") })),
    h("p", { class: "muted small" }, t(can ? "Y-38" : "Y-42")),
    can ? save("link-btn") : null,
    h("div", { class: "bottom-actions two" }, again, can
      ? button([icon("send", { stroke: 2.2 }), btn("Y-09")], async () => { if ((await sendFile(file, btn("Y-09"))) === "none") toast(t("Y-42")); }, { kind: "primary", cls: "btn-big" })
      : save("btn btn-primary btn-big")),
  ]);
}
