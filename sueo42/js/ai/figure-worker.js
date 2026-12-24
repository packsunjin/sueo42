// [점과 선 그림 일꾼] (12/24) MediaPipe 몸(어깨·팔꿈치·손목)과 얼굴 모델을 화면과 다른 스레드에서 돌린다. '내가 직접 해서 보내기'에서만 쓴다.
// 손은 hand-worker.js 가 같은 장면을 따로 본다. 돌려주는 것은 점의 자리뿐이고 장면은 바로 버린다.
//   받음 { type: "init", bundle, wasm, poseModel, faceModel, pick } → 보냄 { type: "ready" } | { type: "error", message }
//   받음 { type: "frame", id, bitmap, ts }                          → 보냄 { type: "points", id, body, face }
"use strict";
let poser = null, facer = null, pick = [], lastTs = 0;
const SEEN = 0.5;           // 몸 점이 이보다 흐리면(가려짐·화면 밖) 없는 점으로 본다

async function init(msg) {
  const vision = await import(msg.bundle), files = await vision.FilesetResolver.forVisionTasks(msg.wasm);
  const base = (model) => ({ baseOptions: { modelAssetPath: model, delegate: "CPU" }, runningMode: "VIDEO" });
  pick = msg.pick;
  poser = await vision.PoseLandmarker.createFromOptions(files, { ...base(msg.poseModel), numPoses: 1 });
  facer = await vision.FaceLandmarker.createFromOptions(files, { ...base(msg.faceModel), numFaces: 1 });
  postMessage({ type: "ready" });
}

function frame({ id, bitmap, ts }) {
  lastTs = Math.max(ts, lastTs + 1);      // MediaPipe 는 시각이 늘 커져야 한다
  let body = null, face = null;
  try {
    const p = poser.detectForVideo(bitmap, lastTs).landmarks[0];
    const at = (i) => (p && p[i] && (p[i].visibility ?? 1) >= SEEN && p[i].x > 0 && p[i].x < 1 && p[i].y < 1 ? [p[i].x, p[i].y] : null);
    if (at(11) && at(12)) body = { rs: at(12), ls: at(11), re: at(14), le: at(13), rw: at(14) && at(16), lw: at(13) && at(15) };
  } catch (e) { /* 이 장면은 몸 없이 */ }
  try {
    const f = facer.detectForVideo(bitmap, lastTs).faceLandmarks[0];
    if (f) face = pick.map((i) => [f[i].x, f[i].y]);
  } catch (e) { /* 이 장면은 얼굴 없이 */ }
  bitmap.close();
  postMessage({ type: "points", id, body, face });
}

onmessage = (ev) => {
  if (ev.data.type === "init") init(ev.data).catch((e) => postMessage({ type: "error", message: String((e && e.message) || e).slice(0, 200) }));
  else frame(ev.data);
};
