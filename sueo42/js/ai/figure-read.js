// [점과 선 그림 — 점 찾기] (12/24) 찍어 둔 장면들에서 손(hands.js 의 일꾼)과 몸·얼굴(figure-worker.js)의 점을 차례로 찾는다.
// 손과 몸·얼굴은 서로 기다리지 않고 따로 나아간다. 장면(그림)은 이 기기 메모리에만 있고, 다 본 장면은 바로 버린다.
import { CONFIG } from "../../config.js";
import { handTracker } from "./hands.js";
import { FACE } from "./figure.js";
import { createFinder } from "./figure-find.js";

const abs = (p) => new URL(p, document.baseURI).href;
const START_MS = 40000, STUCK_MS = 15000;      // 모델 불러오기 / 장면 하나가 이보다 오래 걸리면 고장으로 본다
const files = (src) => ({ bundle: abs(`${src.MEDIAPIPE_DIR}/${CONFIG.MEDIAPIPE_FILE}`), wasm: abs(`${src.MEDIAPIPE_DIR}/wasm`), poseModel: abs(src.POSE_MODEL_URL), faceModel: abs(src.FACE_MODEL_URL), pick: FACE });
const breathe = () => new Promise((go) => { setTimeout(go, 0); });      // 화면이 한 번 그려질 틈

// 몸·얼굴 찾기를 일꾼에서: { find(장면, 시각) → { body, face } 의 Promise, close() }
function inWorker(src) {
  return new Promise((resolve, reject) => {
    const w = new Worker(abs("js/ai/figure-worker.js")), wait = new Map();
    let count = 0;
    const no = (e) => { clearTimeout(timer); w.terminate(); reject(new Error((e && (e.message || (e.data && e.data.message))) || "일꾼 오류")); };
    const timer = setTimeout(no, START_MS, { message: "일꾼 시간 초과" });
    w.onerror = no;
    w.onmessage = (ev) => {
      if (ev.data.type !== "ready") { no(ev); return; }
      clearTimeout(timer); w.onerror = null;
      w.onmessage = ({ data: { id, body, face } }) => { const done = wait.get(id); wait.delete(id); if (done) done({ body, face }); };
      resolve({
        async find(bmp, t) { const copy = await createImageBitmap(bmp), id = ++count; return new Promise((ok) => { wait.set(id, ok); w.postMessage({ type: "frame", id, bitmap: copy, ts: t }, [copy]); }); },
        close() { w.terminate(); },
      });
    };
    w.postMessage({ type: "init", ...files(src) });
  });
}
// 일꾼을 못 쓰는 브라우저(예전 아이폰): 화면 스레드에서. 한 장마다 화면이 그려질 틈을 준다.
// 한 번 만든 것을 계속 쓴다: 드나들 때마다 새로 만들면 WebGL 이 쌓이고, 한도(약 16개)를 넘으면 가장 오래된 것 = 직접 해보기의 손 찾기가 조용히 멈춘다
let page = null;
const onPage = (src) => (page ||= createFinder(files(src)).catch((e) => { page = null; throw e; }))
  .then((f) => ({ find: async (bmp, t) => { await breathe(); return f.find(bmp, t); }, close() {} }));

// 손 찾기. 일꾼이 카메라의 마지막 장면을 아직 보고 있으면(바쁨) 끝날 때까지 기다렸다가 맡긴다
async function findHands(bmp, t, live) {
  while (live()) {
    if (!handTracker.usingWorker) {
      await breathe();
      try { return { hands: handTracker.detect(bmp, t, { z: true }) }; } catch { return { hands: [] }; }      // 이 장면은 손 없이
    }
    let give; const hands = new Promise((ok) => { give = ok; });
    if ((await handTracker.send(bmp, t, { z: true, onHands: give })).sent) return { hands: await hands };
    await handTracker.whenIdle();
  }
  return {};
}
const inTime = (p) => { let timer; return Promise.race([p, new Promise((_, no) => { timer = setTimeout(no, STUCK_MS, new Error("멈춤")); })]).finally(() => clearTimeout(timer)); };

export function createReader() {
  let finder = null, loading = null, closed = false, run = 0, halt = () => {};
  return {
    // 모델을 미리 불러온다(카메라 앞에서 준비하는 동안). 공개 CDN 이 안 되면 앱에 든 복사본으로 한 번 더. 손을 화면 스레드에서 찾는 브라우저면 몸·얼굴도 그렇게
    load() {
      return loading ||= handTracker.loadWorker().then(() => inWorker, () => onPage)
        .then((make) => CONFIG.AI_SOURCES.reduce((p, src) => p.catch(() => make(src)), Promise.reject()))
        .then((f) => { if (closed) f.close(); else finder = f; })
        .catch((e) => { loading = null; throw e; });
    },
    // shots: [{ bmp(ImageBitmap 을 주는 Promise), width, height, t }] → figure.js 의 장면들. onFrame(장면, 몇 번째) 은 하나 끝날 때마다.
    // 도중에 그만두면 null. 다 봤든 그만뒀든 장면은 남기지 않고 바로 버린다
    async read(shots, onFrame) {
      const mine = ++run, live = () => mine === run && !closed, halted = new Promise((_, no) => { halt = no; });
      halted.catch(() => {});
      try {
        await Promise.race([this.load(), halted]);
        const bmps = await Promise.all(shots.map((s) => s.bmp)), out = shots.map(({ width, height, t }) => ({ width, height, t })), left = shots.map(() => 2);
        const part = async (find) => {
          for (let i = 0; i < shots.length && live(); i++) {
            Object.assign(out[i], await inTime(find(bmps[i], shots[i].t)));
            if (!--left[i]) { bmps[i].close(); if (live()) onFrame(out[i], i); }
          }
        };
        await Promise.race([halted, Promise.all([
          part((bmp, t) => findHands(bmp, t, live)),
          part((bmp, t) => finder.find(bmp, t)),
        ])]);
        return live() ? out : null;
      } catch (e) { if (live()) throw e; return null; } finally { shots.forEach((s) => s.bmp.then((b) => b.close(), () => {})); }
    },
    stop() { run += 1; halt(new Error("그만둠")); },
    close() { closed = true; this.stop(); if (finder) finder.close(); finder = null; },
  };
}
