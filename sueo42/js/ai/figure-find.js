// [점과 선 그림 — 몸·얼굴 찾기] (12/24) MediaPipe 몸(어깨·팔꿈치·손목)과 얼굴 모델로 장면 하나에서 점을 찾는다. 돌려주는 것은 점의 자리뿐.
// 보통은 일꾼(figure-worker.js) 안에서 돌고, 일꾼을 못 쓰는 브라우저(예전 아이폰)에서는 figure-read.js 가 화면 스레드에서 그대로 부른다.
import { glCanvas } from "./gl.js";

const SEEN = 0.5;           // 몸 점이 이보다 흐리면(가려짐·화면 밖) 없는 점으로 본다

export async function createFinder({ bundle, wasm, poseModel, faceModel, pick }) {
  const boards = [glCanvas(), glCanvas()];      // 안 되는 브라우저면 큰 파일을 받기 전에 여기서 멈춤
  const vision = await import(bundle), files = await vision.FilesetResolver.forVisionTasks(wasm);
  const base = (model, i) => ({ ...boards[i], baseOptions: { modelAssetPath: model, delegate: "CPU" }, runningMode: "VIDEO" });
  const poser = await vision.PoseLandmarker.createFromOptions(files, { ...base(poseModel, 0), numPoses: 1 });
  const facer = await vision.FaceLandmarker.createFromOptions(files, { ...base(faceModel, 1), numFaces: 1 });
  let lastTs = 0;
  return {
    find(bitmap, ts) {
      if (!(bitmap.width > 0)) return { body: null, face: null };      // 도중에 나가서 이미 버린 장면. 빈 장면을 넘기면 MediaPipe 가 그 뒤로 계속 실패한다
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
      return { body, face };
    },
  };
}
