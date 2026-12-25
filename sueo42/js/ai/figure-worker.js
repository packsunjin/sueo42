// [점과 선 그림 일꾼] (12/24) 몸·얼굴 찾기(figure-find.js)를 화면과 다른 스레드에서 돌린다. '내가 직접 해서 보내기'에서만 쓴다.
// 손은 hand-worker.js 가 같은 장면을 따로 본다. 돌려주는 것은 점의 자리뿐이고 장면은 바로 버린다.
// 클래식 워커: MediaPipe 가 importScripts 를 쓰기 때문(hand-worker.js 와 같음)
//   받음 { type: "init", bundle, wasm, poseModel, faceModel, pick } → 보냄 { type: "ready" } | { type: "error", message }
//   받음 { type: "frame", id, bitmap, ts }                          → 보냄 { type: "points", id, body, face }
"use strict";
let finder = null;

onmessage = ({ data }) => {
  if (data.type === "init") {
    import("./figure-find.js").then((m) => m.createFinder(data)).then((f) => { finder = f; postMessage({ type: "ready" }); })
      .catch((e) => postMessage({ type: "error", message: String((e && e.message) || e).slice(0, 200) }));
    return;
  }
  const found = finder.find(data.bitmap, data.ts);
  data.bitmap.close();
  postMessage({ type: "points", id: data.id, ...found });
};
