// [점과 선 그림] AI 가 찾은 손·얼굴·어깨 점을 이어 그린다. 사진·영상은 쓰지 않고, 못 찾은 점은 짐작해서 그리지 않는다.
// 캔버스 대신 색을 직접 칠해서 어느 기기에서나 같은 그림이 나오고, 시험도 할 수 있다. 결과는 색 번호 배열(gif.js 로 바로 넘김).
// 장면 하나 = { width, height, t, hands: [{ label, landmarks: [[x, y, z] × 21] }], face: [[x, y] …](FACE 순서) | null,
//   body: { rs, ls(어깨), re, le(팔꿈치), rw, lw(손목) — 안 보이면 null } | null } — 좌표는 0~1, 거울처럼 뒤집지 않음(친구가 나를 마주 본 모습)

import { raised, STAY } from "./touchless.js";

// 얼굴에서 쓰는 점(MediaPipe 얼굴 478점 가운데 번호)
const PARTS = {
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  browR: [70, 63, 105, 66, 107], browL: [300, 293, 334, 296, 336],
  eyeR: [33, 160, 159, 158, 133, 153, 145, 144], eyeL: [263, 387, 386, 385, 362, 380, 374, 373],
  lips: [61, 40, 37, 0, 267, 270, 291, 321, 314, 17, 84, 91], mouth: [78, 81, 13, 311, 308, 402, 14, 178],
  nose: [98, 2, 327],
};
export const FACE = Object.values(PARTS).flat();
const AT = {};
{ let i = 0; for (const [k, list] of Object.entries(PARTS)) { AT[k] = [i, i + list.length]; i += list.length; } }

const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const PALM = [0, 1, 5, 9, 13, 17];

export const SIZE = 480;
const BG = [189, 240, 110], INK = [15, 42, 29], HAND = [255, 255, 255], SOFT = [98, 141, 63];

// 색 표: 바탕·선·손과 그 사이 색
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const between = (a, b) => [0.2, 0.4, 0.6, 0.8].map((k) => mix(a, b, k));
export const PALETTE = [BG, INK, HAND, SOFT, ...between(BG, INK), ...between(HAND, INK), ...between(BG, SOFT), ...between(SOFT, INK), ...between(BG, HAND)];
const LUT = new Uint8Array(32 * 32 * 32);
for (let i = 0; i < LUT.length; i++) {
  const c = [((i >> 10) & 31) * 8 + 4, ((i >> 5) & 31) * 8 + 4, (i & 31) * 8 + 4];
  let best = Infinity;
  PALETTE.forEach((p, n) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < best) { best = d; LUT[i] = n; } });
}

// '수어42' 글자(앱 글꼴로 그린 것, 한 칸에 진하기 4단계)
const MARK_W = 64, MARK_H = 22, MARK = Uint8Array.from(atob("AAAAAAAAAABUAQAAAAAAAAAAvgAAAAAA9AIAAAAAAAAAAL4AAJBvAPQCQBUAQBUAAAD/AAD4/wL0AtA/APn/AgCA/wEA/f8H9ALgL0D//wcA4P8HAL7gC/QC9A/A//8PAPnnbwA/wA/0AvgLQG/0H6T/gv9aP8Bf+QL9AwAJ4B/0fwD9Xy+A//8C/gIAAOAf8AoA4E8vgP//Qv+kBgD0HwAAAABAL4Bv+YK/9AsA/QtVVVVVVT/AD/TCP/QLAP8D/f///39/0A/04r/+L8D/Af3///9//vUL9PL//3/wfwBUVb5VFfz/A/Ty//9//B8AAAB+AADw/wD0oqr+b/9bFQAAfgAAQBoA9AIA9Mv//y8AAH4AAAAAAPQCAPTb//8vAAB+AAAAAAD0AgD02///LwAAfgAAAAAA9AIAAAAAAAAAAH4AAAAAAPQCAAAAAAAAAAAVAAAAAABQAQAAAAAAAA=="), (c) => c.charCodeAt(0));

// 수어하는 손(내려놓은 손·다른 사람 손은 뺌). '손만으로 하기'와 같은 기준을 쓰고, 어깨를 모르는 장면이면 보이는 손 모두
const signing = (f) => raised(f, STAY) || f.hands;

// 수어를 하는 동안만 남긴다(앞뒤로 조금 여유)
export function trimmed(frames, slackMs = 250) {
  let on = frames.filter((f) => signing(f).length);
  if (!on.length) on = frames.filter((f) => f.hands.length);
  if (!on.length) return [];
  const a = on[0].t - slackMs, b = on[on.length - 1].t + slackMs;
  return frames.filter((f) => f.t >= a && f.t <= b);
}

// 수어하던 손이 아주 잠깐(0.4초 안) 안 잡힌 장면은 건너뛴다(그동안 앞 장면을 조금 더 보여 줌). 깜빡임만 없애고, 없는 손을 짐작해서 그려 넣지는 않는다
export function steady(frames, gapMs = 400) {
  const n = frames.map((f) => signing(f).length), out = [];
  for (let i = 0; i < frames.length; i++) {
    if (i && n[i] < n[i - 1]) {
      let j = i;
      while (j < frames.length && n[j] < n[i - 1]) j++;
      if (j < frames.length && frames[j].t - frames[i - 1].t <= gapMs) i = j;
    }
    out.push(frames[i]);
  }
  return out;
}

// 그림에 담을 자리 하나를 정한다(장면마다 바뀌면 그림이 흔들리므로): 얼굴·어깨 + 수어하는 손. 내려놓은 손은 넣지 않는다(넣으면 사람이 아주 작아짐)
export function placeOf(frames, size = SIZE) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const see = (p, f) => { const X = Math.min(1.1, Math.max(-0.1, p[0])) * f.width, Y = Math.min(1.1, Math.max(-0.1, p[1])) * f.height; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); };
  const some = frames.some((f) => signing(f).length);
  for (const f of frames) {
    for (const hd of some ? signing(f) : f.hands) hd.landmarks.forEach((p) => see(p, f));
    if (f.face) f.face.forEach((p) => see(p, f));
    if (f.body) { see(f.body.rs, f); see(f.body.ls, f); }
  }
  if (!(x1 > x0)) return null;
  const pad = size * 0.07, s = Math.min((size - pad * 2) / (x1 - x0), (size - pad * 2) / (y1 - y0));
  return { s, x: size / 2 - ((x0 + x1) / 2) * s, y: size / 2 - ((y0 + y1) / 2) * s };
}

export function createPainter(size = SIZE) {
  const blank = new Uint8ClampedArray(size * size * 3), rgb = new Uint8ClampedArray(size * size * 3);
  for (let i = 0; i < blank.length; i += 3) { blank[i] = BG[0]; blank[i + 1] = BG[1]; blank[i + 2] = BG[2]; }

  // 끝이 둥근 선(가장자리는 부드럽게)
  function line(a, b, r, c) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r - 1)), x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0]) + r + 1));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r - 1)), y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1]) + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - a[0], py = y + 0.5 - a[1], k = Math.min(1, Math.max(0, (px * dx + py * dy) / L));
      const ex = px - k * dx, ey = py - k * dy, on = r + 0.5 - Math.sqrt(ex * ex + ey * ey);
      if (on <= 0) continue;
      const i = (y * size + x) * 3, w = on >= 1 ? 1 : on;
      rgb[i] += (c[0] - rgb[i]) * w; rgb[i + 1] += (c[1] - rgb[i + 1]) * w; rgb[i + 2] += (c[2] - rgb[i + 2]) * w;
    }
  }
  const path = (pts, r, c, close) => { for (let i = close ? 0 : 1; i < pts.length; i++) line(pts[(i || pts.length) - 1], pts[i], r, c); };
  function fill(pts, c) {
    const ys = pts.map((p) => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(size - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      const cut = [];
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], v = y + 0.5; if ((p[1] <= v) !== (q[1] <= v)) cut.push(p[0] + ((v - p[1]) / (q[1] - p[1])) * (q[0] - p[0])); });
      cut.sort((m, n) => m - n);
      for (let k = 0; k + 1 < cut.length; k += 2) for (let x = Math.max(0, Math.round(cut[k])); x < Math.min(size, Math.round(cut[k + 1])); x++) { const i = (y * size + x) * 3; rgb[i] = c[0]; rgb[i + 1] = c[1]; rgb[i + 2] = c[2]; }
    }
  }

  // 손: 멀리 있는 손가락부터 테두리와 속을 차례로 그려, 겹친 손가락도 하나씩 보이게
  function hand(hd, P) {
    const K = hd.landmarks.map(P), z = (i) => hd.landmarks[i][2] || 0;
    const span = Math.max(Math.hypot(K[0][0] - K[9][0], K[0][1] - K[9][1]), Math.hypot(K[5][0] - K[17][0], K[5][1] - K[17][1]) * 1.25);
    const r = Math.max(3, span * 0.105), o = Math.max(1.6, r * 0.36);
    const parts = FINGERS.map((f) => ({ far: (z(f[1]) + z(f[2]) + z(f[3])) / 3, draw: () => {
      const pts = f.map((i) => K[i]);
      path(pts, r + o, INK); path(pts, r, HAND);
    } }));
    parts.push({ far: PALM.reduce((n, i) => n + z(i), 0) / PALM.length, draw: () => {
      const pts = PALM.map((i) => K[i]);
      path(pts, r + o, INK, true); fill(pts, HAND); path(pts, r, HAND, true);
    } });
    parts.sort((a, b) => b.far - a.far).forEach((p) => p.draw());
  }

  // 어깨와 팔: 팔은 팔꿈치가 잡힌 장면만. 팔 끝은 몸에서 찾은 손목 가까이에 손이 잡혔으면 그 손의 손목, 아니면 몸에서 찾은 손목
  function arms(f, P) {
    const { rs, ls, re, le, rw, lw } = f.body, wide = Math.hypot(P(rs)[0] - P(ls)[0], P(rs)[1] - P(ls)[1]), r = Math.max(3, wide * 0.028);
    line(P(rs), P(ls), r, SOFT);
    const free = f.hands.map((hd) => P(hd.landmarks[0]));
    const sides = [[rs, re, rw], [ls, le, lw]].filter((x) => x[1]).map(([a, b, c]) => ({ a: P(a), b: P(b), c: c && P(c) }));
    const pairs = sides.flatMap((x) => (x.c ? free.map((w) => ({ x, w, d: Math.hypot(w[0] - x.c[0], w[1] - x.c[1]) })) : [])).filter((q) => q.d < wide * 0.45).sort((m, n) => m.d - n.d);
    for (const q of pairs) if (!q.x.hand && !sides.some((x) => x.hand === q.w)) q.x.hand = q.w;
    for (const x of sides) { line(x.a, x.b, r, SOFT); const end = x.hand || x.c; if (end) line(x.b, end, r, SOFT); }
  }
  // 오른쪽 아래의 작은 이름(어디서 만든 그림인지)
  function mark() {
    const left = size - MARK_W - 14, top = size - MARK_H - 13;
    for (let y = 0; y < MARK_H; y++) for (let x = 0; x < MARK_W; x++) {
      const k = ((MARK[(y * MARK_W + x) >> 2] >> ((x & 3) * 2)) & 3) / 3, i = ((top + y) * size + left + x) * 3;
      if (k) for (let j = 0; j < 3; j++) rgb[i + j] += (SOFT[j] - rgb[i + j]) * k;
    }
  }

  // 장면 하나 → 색 번호 배열
  return function paint(f, at) {
    const P = (p) => [p[0] * f.width * at.s + at.x, p[1] * f.height * at.s + at.y];
    rgb.set(blank);
    mark();
    if (f.body) arms(f, P);
    if (f.face) {
      const F = f.face.map(P), part = (k) => F.slice(...AT[k]), w = Math.hypot(F[AT.oval[0] + 8][0] - F[AT.oval[0] + 26][0], F[AT.oval[0] + 8][1] - F[AT.oval[0] + 26][1]) / 100;
      path(part("oval"), Math.max(1, w * 1.4), SOFT, true);
      path(part("nose"), Math.max(0.9, w * 1.1), SOFT);
      path(part("browR"), Math.max(1.5, w * 2.6), INK); path(part("browL"), Math.max(1.5, w * 2.6), INK);
      for (const k of ["eyeR", "eyeL"]) { fill(part(k), INK); path(part(k), Math.max(0.8, w * 0.9), INK, true); }
      path(part("lips"), Math.max(1, w * 1.3), INK, true); fill(part("mouth"), INK);
    }
    f.hands.map((hd) => ({ hd, far: hd.landmarks[0][2] || 0 })).forEach(({ hd }) => hand(hd, P));
    const px = new Uint8Array(size * size);
    for (let i = 0, k = 0; i < px.length; i++, k += 3) px[i] = LUT[((rgb[k] >> 3) << 10) | ((rgb[k + 1] >> 3) << 5) | (rgb[k + 2] >> 3)];
    return px;
  };
}
