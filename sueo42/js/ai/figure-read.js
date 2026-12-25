// [점과 선 그림 — 점 찾기] (12/24) 찍어 둔 장면들에서 손(hands.js 의 일꾼)과 몸·얼굴(figure-worker.js)의 점을 차례로 찾는다.
// 손과 몸·얼굴은 서로 기다리지 않고 따로 나아간다. 장면(그림)은 이 기기 메모리에만 있고, 다 본 장면은 바로 버린다.
import { CONFIG } from "../../config.js";
import { handTracker } from "./hands.js";
import { FACE } from "./figure.js";

const abs = (p) => new URL(p, document.baseURI).href;
const START_MS = 40000, STUCK_MS = 15000;      // 모델 불러오기 / 장면 하나가 이보다 오래 걸리면 고장으로 본다

function spawn(src) {
  return new Promise((resolve, reject) => {
    const w = new Worker(abs("js/ai/figure-worker.js"));
    const no = (e) => { clearTimeout(timer); w.terminate(); reject(new Error((e && (e.message || (e.data && e.data.message))) || "일꾼 오류")); };
    const timer = setTimeout(no, START_MS, { message: "일꾼 시간 초과" });
    w.onerror = no;
    w.onmessage = (ev) => { if (ev.data.type !== "ready") { no(ev); return; } clearTimeout(timer); resolve(w); };
    w.postMessage({ type: "init", bundle: abs(`${src.MEDIAPIPE_DIR}/vision_bundle.mjs`), wasm: abs(`${src.MEDIAPIPE_DIR}/wasm`), poseModel: abs(src.POSE_MODEL_URL), faceModel: abs(src.FACE_MODEL_URL), pick: FACE });
  });
}
// 손 찾기: 카메라의 마지막 장면을 아직 보고 있으면(바쁨) 끝날 때까지 기다렸다가 맡긴다
async function findHands(bmp, t, live) {
  while (live()) {
    let give; const hands = new Promise((ok) => { give = ok; });
    if ((await handTracker.send(bmp, t, { z: true, onHands: give })).sent) return { hands: await hands };
    if (!handTracker.usingWorker) throw new Error("손 일꾼이 없음");
    await handTracker.whenIdle();
  }
  return {};
}
const inTime = (p) => { let timer; return Promise.race([p, new Promise((_, no) => { timer = setTimeout(no, STUCK_MS, new Error("멈춤")); })]).finally(() => clearTimeout(timer)); };

export function createReader() {
  let worker = null, loading = null, closed = false, run = 0, halt = () => {};
  const wait = new Map();
  return {
    // 모델을 미리 불러온다(카메라 앞에서 준비하는 동안). 공개 CDN 이 안 되면 앱에 든 복사본으로 한 번 더
    load() {
      return loading ||= CONFIG.AI_SOURCES.reduce((p, src) => p.catch(() => spawn(src)), Promise.reject()).then((w) => {
        if (closed) { w.terminate(); return; }
        worker = w;
        w.onmessage = (ev) => { const done = wait.get(ev.data.id); wait.delete(ev.data.id); if (done) done(ev.data); };
        w.onerror = null;
      }).catch((e) => { loading = null; throw e; });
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
          part(async (bmp, t) => { const copy = await createImageBitmap(bmp); return new Promise((ok) => { const id = `${mine}-${t}`; wait.set(id, ({ body, face }) => ok({ body, face })); worker.postMessage({ type: "frame", id, bitmap: copy, ts: t }, [copy]); }); }),
        ])]);
        return live() ? out : null;
      } catch (e) { if (live()) throw e; return null; } finally { shots.forEach((s) => s.bmp.then((b) => b.close(), () => {})); }
    },
    stop() { run += 1; wait.clear(); halt(new Error("그만둠")); },
    close() { closed = true; this.stop(); if (worker) worker.terminate(); worker = null; },
  };
}
