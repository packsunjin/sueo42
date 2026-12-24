// [움직이는 그림 만들기] 장면들을 움직이는 GIF 하나로 묶는다(이 기기 안에서, 다른 라이브러리 없이).
// 앞 장면과 달라진 네모만 담고 그 안에서 그대로인 칸은 '비침'으로 두어 파일을 작게 한다.
//   encodeGif({ width, height, palette, frames }) → Uint8Array
//   palette: [[r, g, b] …] 255개까지(비침 자리는 스스로 붙임), frames: [{ px: 칸마다 색 번호(Uint8Array), ms: 보이는 시간 }]

export function encodeGif({ width, height, palette, frames, loop = true }) {
  const clear = palette.length;                                  // 비침 색 번호
  let bits = 2;
  while ((1 << bits) < palette.length + 1) bits += 1;
  const out = new Bytes(64 * 1024);
  out.text("GIF89a");
  out.u16(width); out.u16(height);
  out.u8(0x80 | ((bits - 1) << 4) | (bits - 1)); out.u8(0); out.u8(0);
  for (let i = 0; i < 1 << bits; i++) for (let k = 0; k < 3; k++) out.u8(palette[i] ? palette[i][k] : 0);
  if (loop) { out.u8(0x21); out.u8(0xff); out.u8(11); out.text("NETSCAPE2.0"); out.u8(3); out.u8(1); out.u16(0); out.u8(0); }

  const lzw = makeLzw(bits);
  let before = null, wantMs = 0, gaveCs = 0;
  for (const f of frames) {
    // 시간은 1/100초 단위라 남는 몫을 다음 장면으로 넘긴다. 2 아래면 천천히 보여 주는 앱이 있어 2 부터
    wantMs += f.ms;
    const cs = Math.max(2, Math.round(wantMs / 10) - gaveCs);
    gaveCs += cs;
    const box = before ? changed(before, f.px, width, height) : { x: 0, y: 0, w: width, h: height };
    out.u8(0x21); out.u8(0xf9); out.u8(4); out.u8(0x04 | (before ? 1 : 0)); out.u16(cs); out.u8(clear); out.u8(0);
    out.u8(0x2c); out.u16(box.x); out.u16(box.y); out.u16(box.w); out.u16(box.h); out.u8(0);
    const px = new Uint8Array(box.w * box.h);
    for (let y = 0, o = 0; y < box.h; y++) for (let x = 0, i = (box.y + y) * width + box.x; x < box.w; x++, i++) px[o++] = before && before[i] === f.px[i] ? clear : f.px[i];
    lzw(px, out);
    before = f.px;
  }
  out.u8(0x3b);
  return out.done();
}

// 달라진 칸을 모두 담는 네모(그대로면 한 칸)
function changed(a, b, W, H) {
  let x0 = W, x1 = -1, y0 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const s = y * W;
    let l = 0;
    while (l < W && a[s + l] === b[s + l]) l += 1;
    if (l === W) continue;
    let r = W - 1;
    while (a[s + r] === b[s + r]) r -= 1;
    if (y0 < 0) y0 = y;
    y1 = y; if (l < x0) x0 = l; if (r > x1) x1 = r;
  }
  return y0 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// GIF 의 LZW 압축(코드 표 4096칸이 차면 비우고 다시)
function makeLzw(bits) {
  const next = new Int16Array(4096 << bits), CLEAR = 1 << bits, END = CLEAR + 1;
  return (px, out) => {
    out.u8(bits);
    let size = bits + 1, free = END + 1, acc = 0, have = 0;
    const block = new Uint8Array(255);
    let n = 0;
    const put = (code) => {
      acc |= code << have; have += size;
      while (have >= 8) { block[n++] = acc & 255; acc >>>= 8; have -= 8; if (n === 255) { out.u8(255); out.raw(block, 255); n = 0; } }
    };
    next.fill(0); put(CLEAR);
    let cur = px[0];
    for (let i = 1; i < px.length; i++) {
      const slot = (cur << bits) | px[i], go = next[slot];
      if (go) { cur = go; continue; }
      put(cur);
      if (free < 4096) { next[slot] = free; if (free === 1 << size) size += 1; free += 1; }
      else { put(CLEAR); next.fill(0); size = bits + 1; free = END + 1; }
      cur = px[i];
    }
    put(cur); put(END);
    if (have > 0) { block[n++] = acc & 255; }
    if (n) { out.u8(n); out.raw(block, n); }
    out.u8(0);
  };
}

class Bytes {
  constructor(size) { this.b = new Uint8Array(size); this.n = 0; }
  room(k) { if (this.n + k > this.b.length) { const b = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); b.set(this.b); this.b = b; } }
  u8(v) { this.room(1); this.b[this.n++] = v; }
  u16(v) { this.u8(v & 255); this.u8((v >> 8) & 255); }
  text(s) { for (const c of s) this.u8(c.charCodeAt(0)); }
  raw(a, k) { this.room(k); this.b.set(k === a.length ? a : a.subarray(0, k), this.n); this.n += k; }
  done() { return this.b.slice(0, this.n); }
}
