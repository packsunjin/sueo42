// [손 좌표 정규화] docs/tech/structure.md 4절 그대로. 학습 코드(ml-engineer, Python)와 한 글자도 달라지면 안 된다 — docs/tech/norm-testcases.json 으로 둘 다 시험한다.
//
// 입력 프레임 모양(앱이 기록하는 것):
//   { width, height, hands: [ { label: "Left"|"Right", landmarks: [[x, y], …21개] } ] }   x·y 는 MediaPipe 0~1 비율, 뒤집지 않은 원래 프레임 기준
// 출력: [30][84] 숫자 배열. 한 프레임 84 = [실제 오른손 42, 실제 왼손 42], 손 42 = x,y 번갈아 21점

export const SEQ_LEN = 30;
export const HAND_LEN = 42;
export const FEAT_LEN = 84;
const EPS = 1e-6;

// 4-1. 비율 → 픽셀 (가로세로 비율 보정). z 는 버림
export function toPixels(landmarks, width, height) {
  return landmarks.map(([x, y]) => [x * width, y * height]);
}

// 4-2. 손 하나: 손목(0) 기준, 손목~중지 뿌리(9) 거리로 나눔. 크기 < 1e-6 이면 null(그 손 없음)
export function normalizeHand(px) {
  if (!px || px.length !== 21) return null;
  const [x0, y0] = px[0];
  const size = Math.sqrt((px[9][0] - x0) ** 2 + (px[9][1] - y0) ** 2);
  if (!(size >= EPS)) return null;
  const out = new Array(HAND_LEN);
  for (let k = 0; k < 21; k++) {
    out[2 * k] = (px[k][0] - x0) / size;
    out[2 * k + 1] = (px[k][1] - y0) / size;
  }
  return out;
}

// 4-3. 실제 오른손/왼손 자리 나누기 (픽셀 좌표로 돌려줌)
//   flip=true: MediaPipe "Left" = 실제 오른손, "Right" = 실제 왼손 (뒤집지 않은 프레임을 넣으므로)
//   두 손이 같은 라벨이면: 손목 x 가 작은(화면 왼쪽) 손 = 실제 오른손
export function assignHands(frame, flip) {
  const hands = (frame.hands || []).slice(0, 2).map((hd) => ({
    label: hd.label,
    px: toPixels(hd.landmarks, frame.width, frame.height),
  }));
  const isRight = (label) => (flip ? label === "Left" : label === "Right");
  let right = null, left = null;
  if (hands.length === 2 && hands[0].label === hands[1].label) {
    const [a, b] = hands[0].px[0][0] <= hands[1].px[0][0] ? hands : [hands[1], hands[0]];
    right = a.px; left = b.px;
  } else {
    for (const hd of hands) {
      if (isRight(hd.label)) right = hd.px; else left = hd.px;
    }
  }
  return { right, left };
}

// 프레임 하나 → { feat: 84개, present: 손이 하나라도 있는지 }. 없는 손 자리는 42개 모두 0 (4-4)
export function frameFeatures(frame, flip) {
  const { right, left } = assignHands(frame, flip);
  const r = normalizeHand(right);
  const l = normalizeHand(left);
  const feat = new Array(FEAT_LEN).fill(0);
  if (r) for (let i = 0; i < HAND_LEN; i++) feat[i] = r[i];
  if (l) for (let i = 0; i < HAND_LEN; i++) feat[HAND_LEN + i] = l[i];
  return { feat, present: !!(r || l) };
}

// 몸 기준 위치 6칸(11/16, training/norm.py body_features 와 같음):
//   [실제 오른손 손목 x,y, 실제 왼손 손목 x,y, 코 x,y] = (점 − 양어깨 가운데) / 어깨 너비(픽셀).
//   frame.body = { nose:[x,y], rs:[x,y], ls:[x,y] } (0~1 비율, rs = 사람의 오른어깨). 어깨가 없으면 6칸 0
export const BODY_LEN = 6;
export const FULL_LEN = FEAT_LEN + BODY_LEN;
export function bodyFeatures(frame, flip) {
  const out = new Array(BODY_LEN).fill(0);
  const b = frame.body;
  if (!b || !b.rs || !b.ls) return out;
  const [rs, ls] = toPixels([b.rs, b.ls], frame.width, frame.height);
  const cx = (rs[0] + ls[0]) / 2, cy = (rs[1] + ls[1]) / 2;
  const w = Math.sqrt((rs[0] - ls[0]) ** 2 + (rs[1] - ls[1]) ** 2);
  if (!(w >= EPS)) return out;
  const { right, left } = assignHands(frame, flip);
  [right, left].forEach((px, slot) => {
    if (normalizeHand(px)) { out[2 * slot] = (px[0][0] - cx) / w; out[2 * slot + 1] = (px[0][1] - cy) / w; }
  });
  if (b.nose) {
    const [[nx, ny]] = toPixels([b.nose], frame.width, frame.height);
    out[4] = (nx - cx) / w; out[5] = (ny - cy) / w;
  }
  return out;
}

// 4-5 2번: 출력 i 번째가 고를 원본 번호 = round(i·(N−1)/29), 0.5 는 올림, 정수 계산
export function sampleIndex(i, n) {
  if (n === 1) return 0;
  return Math.floor((2 * i * (n - 1) + (SEQ_LEN - 1)) / (2 * (SEQ_LEN - 1)));
}

// 앞뒤 자르기 + 30프레임으로 고르기. 입력은 frameFeatures 결과 배열
export function toSequence(featFrames) {
  let first = -1, last = -1;
  featFrames.forEach((f, i) => { if (f.present) { if (first < 0) first = i; last = i; } });
  if (first < 0) return null;
  const kept = featFrames.slice(first, last + 1);
  const n = kept.length;
  return Array.from({ length: SEQ_LEN }, (_, i) => kept[sampleIndex(i, n)].feat.slice());
}

// 4-5 0번: 손이 잡힌 프레임 비율(자르기 전 전체 기준)
export function handRatio(featFrames) {
  if (!featFrames.length) return 0;
  return featFrames.filter((f) => f.present).length / featFrames.length;
}

// 앱에서 부르는 한 번에 하기: 비율이 minRatio 미만이거나 손 잡힌 프레임이 minFrames 개 미만이면 { error: "E-09" }
// 아니면 { features: [30][90], windows }. (11/16) 동작 뒤 손을 내리면 비율이 떨어지므로 앱은 minRatio 0 + minFrames 로 판단
export function prepareFeatures(frames, { flip, minRatio = 0, minFrames = 0 }) {
  const ff = frames.map((f) => {          // 한 프레임 = 손 모양 84 + 몸 기준 위치 6 = 90
    const r = frameFeatures(f, flip);
    return { feat: r.feat.concat(bodyFeatures(f, flip)), present: r.present };
  });
  if (handRatio(ff) < minRatio) return { error: "E-09" };
  if (ff.filter((f) => f.present).length < minFrames) return { error: "E-09" };
  const features = toSequence(ff);
  if (!features) return { error: "E-09" };
  return { features, windows: windowSequences(ff) };
}

// (12/23) 느린 폰은 손 좌표가 초당 8~15장만 나온다. 모델은 초당 30장 자료로 배웠고 아래 창(33장 ≈ 1.1초)도 30장 기준이라, 그대로 넣으면 창이 2~4초로 늘어나 순위가 흐려진다.
// 찍힌 시각(t, ms)을 보고 1/30초마다 한 장이 되게 두 장 사이를 이어 메운다(앱에서만, 학습 규칙은 그대로).
// 사전 영상 42개로 잰 1위 개수: 초당 15장 29 → 34, 7.5장 29 → 32(docs/spec/lesson.md 「손만으로 하기」). 초당 25장이 넘는 기기는 그대로 둔다
export function evenFrames(frames, step = 1000 / 30) {
  const n = frames.length;
  if (n < 2 || !(frames[0].t >= 0) || (frames[n - 1].t - frames[0].t) / (n - 1) < step * 1.2) return frames;
  const out = [], mid = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
  const pair = (fr) => fr.hands.length === 2 && fr.hands[0].label === fr.hands[1].label;     // 두 손 이름이 같으면 짝을 지을 수 없음
  let j = 0;
  for (let t = frames[0].t; t <= frames[n - 1].t + 0.5; t += step) {
    while (j < n - 2 && frames[j + 1].t <= t) j++;
    const a = frames[j], b = frames[j + 1], k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0, near = k < 0.5 ? a : b;
    if (pair(a) || pair(b)) { out.push({ ...near, t }); continue; }
    const hands = [];
    for (const label of ["Left", "Right"]) {
      const x = a.hands.find((hd) => hd.label === label), y = b.hands.find((hd) => hd.label === label);
      if (x && y) hands.push({ label, landmarks: x.landmarks.map((p, i) => mid(p, y.landmarks[i], k)) });
      else if (near === a ? x : y) hands.push(near === a ? x : y);
    }
    out.push({ ...near, hands, t });
  }
  return out;
}

// 녹화(3초)는 학습 구간(AI-Hub 단어 구간, 중앙 32프레임 ≈ 1.1초)보다 길어 앞뒤 쉬는 시간이 섞인다.
// 손이 잡힌 범위 안에서 33프레임 창을 8프레임씩 밀며 잘라 각각 30프레임으로 고른다. 맨 앞은 범위 전체.
// 모델은 창마다 순위를 내고 합친다(model.js rank). 범위가 40프레임 이하면 전체 하나만.
export const WIN_LEN = 33, WIN_STEP = 8;
export function windowSequences(featFrames) {
  let first = -1, last = -1;
  featFrames.forEach((f, i) => { if (f.present) { if (first < 0) first = i; last = i; } });
  if (first < 0) return [];
  const kept = featFrames.slice(first, last + 1);
  const out = [toSequence(kept)];
  if (kept.length > 40) {
    // 녹화가 사전 영상 길이만큼 길어져도 창이 12개(model.js BATCH)를 넘지 않게 간격을 넓힌다
    const step = Math.max(WIN_STEP, Math.ceil((kept.length - WIN_LEN) / 10));
    for (let s = 0; s + WIN_LEN <= kept.length; s += step) {
      const seq = toSequence(kept.slice(s, s + WIN_LEN));
      if (seq) out.push(seq);
    }
  }
  return out.slice(0, 12);   // model.js BATCH 와 같은 최대 개수
}

// ── (11/19) 거울처럼 따라 한 동작 맞추기 ──
// 사전 영상을 마주 보고 따라 하면 많은 사람이 거울처럼 반대 손을 쓴다. 사전 영상 42개로 재 보니
// 그대로 넣으면 상위1 38/42 인데, 거울처럼 한 동작은 9/42 로 떨어졌다(scratchpad 실험, design.md 16절).
// 그래서 더 많이 움직인 손이 왼손이면 좌우를 뒤집어 넣고, 두 손이 비슷하게 움직이면 두 방향 다 모델에 넣어 본다(model.js rankBest).
// 이렇게 하면 그대로 한 동작·거울처럼 한 동작 모두 36/42. 왼손잡이도 같은 효과.

// 좌우를 뒤집은 프레임: x → 1−x, MediaPipe 손 라벨 맞바꿈, 오른어깨·왼어깨 맞바꿈
export function mirrorFrame(f) {
  const fx = (p) => (p ? [1 - p[0], p[1]] : null);
  return {
    ...f,
    hands: (f.hands || []).map((hd) => ({ label: hd.label === "Left" ? "Right" : "Left", landmarks: hd.landmarks.map(([x, y]) => [1 - x, y]) })),
    body: f.body && f.body.rs && f.body.ls ? { nose: fx(f.body.nose), rs: fx(f.body.ls), ls: fx(f.body.rs) } : f.body || null,
  };
}

// 실제 오른손·왼손 손목이 움직인 거리 합(픽셀)
export function handMotion(frames, flip) {
  const sum = [0, 0], prev = [null, null];
  for (const f of frames) {
    const { right, left } = assignHands(f, flip);
    [right, left].forEach((px, k) => {
      if (!px) return;
      if (prev[k]) sum[k] += Math.hypot(px[0][0] - prev[k][0], px[0][1] - prev[k][1]);
      prev[k] = px[0];
    });
  }
  return { right: sum[0], left: sum[1] };
}

// 어느 방향으로 모델에 넣을지: "as-is"(그대로) | "mirror"(뒤집어서) | "both"(둘 다 넣어 보고 모델이 고름)
export const MIRROR_RATIO = 1.5;
export function mirrorPlan(frames, flip) {
  const { right, left } = handMotion(frames, flip);
  const q = left / (right + 1e-6);
  if (q > MIRROR_RATIO) return "mirror";
  if (q < 1 / MIRROR_RATIO) return "as-is";
  return "both";
}
