// [손만으로] (12/23) 폰을 세워 두고 손만으로 하기: ① 손을 올리면 저절로 기록을 시작하고 내리면 끝낸다 ② 후보가 나오면 수어 숫자를 들어 고른다.
// 여기는 계산만 한다(카메라·화면은 screens/lab.js, 시험은 tests/app-logic.test.mjs). AI 가 무엇을 맞혔는지와 상관없는 '언제 시작하고 무엇을 눌렀나'만 정한다.
// 숫자는 사전 영상 42개에서 잰 값: 쉬는 손은 안 보이거나 어깨에서 어깨너비 1.5배 아래, 수어하는 손은 그 위에 있다.

const UP = 1.25;        // 어깨에서 이만큼(어깨너비 = 1) 아래보다 위에 있으면 '올린 손'
export const STAY = 1.55;      // 기록하는 동안은 여기까지 내려와도 하는 중('잃어버리다'처럼 아래로 내리는 수어가 있음)
const NEAR = 0.7;       // 손바닥 길이가 어깨너비의 이만큼보다 크면 폰을 만지는 손(카메라에 아주 가까움) → 세지 않음
const SIDE = 2.4;       // 몸 가운데에서 옆으로 이보다 멀면 다른 사람 손

// 손마다 어디에 있나(어깨너비 = 1): down 은 어깨에서 아래로, x·side 는 몸 가운데에서 옆으로, face 는 코에서 떨어진 거리, palm 은 손바닥 길이. 얼굴·어깨가 안 보이면 알 수 없으므로 null
function places(frame) {
  const { width: W, height: H, body } = frame;
  if (!body || !body.rs || !body.ls) return null;
  const rx = body.rs[0] * W, ry = body.rs[1] * H, lx = body.ls[0] * W, ly = body.ls[1] * H;
  const wide = Math.hypot(rx - lx, ry - ly), cx = (rx + lx) / 2, cy = (ry + ly) / 2;
  if (!(wide > W * 0.08)) return null;
  return (frame.hands || []).map((hand) => {
    const p = hand.landmarks, wx = p[0][0] * W, wy = p[0][1] * H, mx = p[9][0] * W, my = p[9][1] * H, x = ((wx + mx) / 2 - cx) / wide, down = ((wy + my) / 2 - cy) / wide;
    const face = body.nose ? Math.hypot(x - (body.nose[0] * W - cx) / wide, down - (body.nose[1] * H - cy) / wide) : 9;
    return { hand, down, x, side: Math.abs(x), face, palm: Math.hypot(wx - mx, wy - my) / wide };
  });
}
const isUp = (line) => (x) => x.down < line && x.palm < NEAR && x.side < SIDE;
// 올린 손만 고른다
export function raised(frame, line = UP) {
  const all = places(frame);
  return all && all.filter(isUp(line)).map((x) => x.hand);
}
// 폰을 만지는 손(카메라에 아주 가까운 손)이 있나
export const touching = (frame) => (places(frame) || []).some((x) => x.palm >= NEAR);

// ① 손 올리면 시작 · 내리면 끝. push(프레임, 시각 ms) 를 손 좌표가 올 때마다 부른다.
//   단계: nobody(얼굴·어깨가 안 보임) → down(손을 내리기를 기다림: 만지작거리다 시작되지 않게) → ready(올리면 시작) → rec(기록 중)
//   돌려주는 일: "start"(frames = 올리기 직전 조금부터), "stop"(끝), "cancel"(너무 짧아 없던 일로), null
export function createStarter({ restMs = 450, downMs = 550, minMs = 400, maxMs = 8000, preMs = 350 } = {}) {
  let phase = "nobody", restFrom = -1, upFrom = 0, lastUp = 0, ups = 0, before = [];
  const s = {
    get phase() { return phase; },
    get before() { return before.map((b) => b.frame); },
    reset() { phase = "nobody"; restFrom = -1; ups = 0; before = []; },
    push(frame, now) {
      const up = raised(frame, phase === "rec" ? STAY : UP);
      if (phase === "rec") {
        if (up && up.length) lastUp = now;
        if (now - lastUp < downMs && now - upFrom < maxMs) return null;
        const short = lastUp - upFrom < minMs;
        s.reset();
        return short ? "cancel" : "stop";
      }
      if (!up) { s.reset(); return null; }
      if (phase === "nobody" || touching(frame)) { phase = "down"; before = []; ups = 0; if (touching(frame)) { restFrom = -1; return null; } }   // 폰을 만지던 손을 거두다 시작되지 않게
      if (up.length) { restFrom = -1; ups += 1; } else { ups = 0; if (restFrom < 0) restFrom = now; }
      if (phase === "down") { if (restFrom >= 0 && now - restFrom >= restMs) phase = "ready"; else return null; }
      before.push({ frame, now });
      while (before.length && now - before[0].now > preMs) before.shift();
      if (ups < 2) return null;             // 한 장만 잡힌 것은 잘못 본 것일 수 있어 두 장부터
      phase = "rec"; upFrom = lastUp = now;
      return "start";
    },
  };
  return s;
}

// ② 수어 숫자 읽기(국립국어원 사전의 숫자): 1 검지, 2 검지·중지, 3 검지·중지·약지, 4 엄지만 접음, 5 엄지만 폄, 6 검지·엄지. 다른 모양이면 0
const TIPS = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
export function fingers(landmarks, width, height) {
  const p = landmarks.map(([x, y]) => [x * width, y * height]);
  const d = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
  const palm = Math.max(d(0, 9), d(0, 5), d(0, 17), 1e-6);
  // 손가락 하나: 1 폄, 0 접음, -1 어중간함(그러면 숫자를 읽지 않음)
  const long = TIPS.map(([m, a, b, tip]) => {
    const len = d(m, a) + d(a, b) + d(b, tip), straight = d(m, tip) / (len || 1), reach = d(0, tip) / (d(0, a) || 1);
    if (straight > 0.9 && reach > 1.12 && len > palm * 0.42) return 1;
    return reach < 1.06 || straight < 0.72 ? 0 : -1;
  });
  // 엄지: 새끼 뿌리 → 검지 뿌리 쪽으로 손 바깥에 나와 있으면 폄
  const kx = p[5][0] - p[17][0], ky = p[5][1] - p[17][1], k = Math.hypot(kx, ky);
  const out = k > palm * 0.2 ? ((p[4][0] - p[5][0]) * kx + (p[4][1] - p[5][1]) * ky) / k / palm : d(4, 5) / palm - 0.35;
  const thumb = out > 0.42 ? 1 : out < 0.3 ? 0 : -1;
  // 검지와 새끼가 벌어진 각도: 숫자 4 는 39~62도, 힘 뺀 손은 0~13도(사전 영상)
  const way = (a, b) => Math.atan2(p[b][1] - p[a][1], p[b][0] - p[a][0]);
  let open = Math.abs(way(5, 8) - way(17, 20)) * 180 / Math.PI;
  if (open > 180) open = 360 - open;
  return { thumb, long, open };
}
const SHAPES = { "0:1000": 1, "0:1100": 2, "0:1110": 3, "0:1111": 4, "1:0000": 5, "1:1000": 6 };
export function signNumber(landmarks, width, height) {
  const { thumb, long, open } = fingers(landmarks, width, height);
  const n = SHAPES[`${thumb}:${long.join("")}`] || 0;
  return n === 4 && open < 22 ? 0 : n;         // 힘 뺀 손을 4 로 읽지 않게
}

// 후보 고르기: 같은 숫자를 holdMs 동안 가만히 들고 있으면 done(한 번만). 내리거나 다른 모양이 되면 처음부터(= 취소).
// 하던 수어를 숫자로 잘못 읽지 않게: 한 손만 올려서, 얼굴에서 떨어진 곳에, 움직이지 않고 든 것만 읽는다. 그리고 손을 한 번 내린 다음부터 읽는다.
//   (이 조건이 없을 때는 사전 영상 42개 중 5개가 숫자로 골라졌고, 있으면 0개)
const STILL = 0.22, FACE = 0.55;
export function createPicker(count, { holdMs = 1200, gapMs = 260 } = {}) {
  let no = 0, since = 0, last = 0, from = null, lock = true, restFrom = -1;
  return {
    push(frame, now) {
      const up = (places(frame) || []).filter(isUp(UP)), one = up.length === 1 && up[0].face > FACE ? up[0] : null;
      let n = one ? signNumber(one.hand.landmarks, frame.width, frame.height) : 0;
      if (n > count) n = 0;
      if (lock) {
        if (up.length || !frame.body) restFrom = -1; else if (restFrom < 0) restFrom = now; else if (now - restFrom > gapMs) { lock = false; restFrom = -1; }
        return { no: 0, k: 0, done: false };
      }
      if (n > 0 && (n !== no || Math.hypot(one.x - from.x, one.down - from.down) > STILL)) { no = n; since = last = now; from = one; }
      else if (n > 0) last = now;
      else if (now - last > gapMs) no = 0;
      const r = { no, k: no ? Math.min(1, (now - since) / holdMs) : 0, done: false };
      if (r.k >= 1) { r.done = lock = true; no = 0; }
      return r;
    },
  };
}
