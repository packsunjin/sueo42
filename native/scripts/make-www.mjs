// 앱에 담을 화면(www)을 ../sueo42 에서 골라 복사한다. 아래에 적은 것만 들어간다(웹에만 쓰는 것·안 쓰는 것·학습 자료가 섞이지 않게).
// 쓰는 법: npm run www   (빠진 사전 그림·영상을 먼저 받고 이 파일을 부른다. npm run android · ios · sync 도 이것부터)
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { licensePage } from "./licenses.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const SRC = join(here, "../../sueo42");
export const OUT = join(here, "../www");

const VISION = "vendor/mediapipe/tasks-vision@0.10.14";
// 담는 것(폴더는 통째로). 글꼴·AI 파일은 앱이 부르는 것만
export const KEEP = [
  "privacy.html", "config.js",
  "css", "js", "data/words.csv",
  "img/logo-full.png", "img/logo-mark.png",
  "model",
  "media/sldict",
  "vendor/SOURCES.md", "vendor/LICENSE-tfjs.txt", "vendor/LICENSE-mediapipe.txt",
  "vendor/outfit@5.3.0", "vendor/astryx-theme-butter@0.7.16/LICENSE.txt",
  "vendor/pretendard-variable@1.3.9",
  "vendor/tfjs@4.22.0/tf.min.js",
  "vendor/mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.js",
  "vendor/mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm",
  "vendor/mediapipe/hand_landmarker/float16-1/hand_landmarker.task",
  "vendor/mediapipe/pose_landmarker/lite-float16-1/pose_landmarker_lite.task",
  "vendor/mediapipe/face_landmarker/float16-1/face_landmarker.task",
];
// 빼는 것과 까닭: sw.js·manifest.webmanifest(앱에는 이미 다 들어 있음) · say.html·img/card*.png(대화창 링크 카드, 웹 주소에서만 씀)
//   · img/icon*·apple-touch-icon(앱 아이콘은 native/ 안에 따로) · qa/ · vision_wasm_nosimd_*(오래된 폰용, 이 앱이 열리는 폰은 모두 SIMD 됨) · 안 쓰는 vendor 폴더

// index.html 은 웹에서만 뜻이 있는 줄(설치 안내 파일·링크 카드)을 빼고 담는다
export function forApp(html) {
  const cut = [/^\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*\n/gm, /^\s*<meta (?:property="og:|name="twitter:)[^>]*>\s*\n/gm, /^\s*<!-- 대화창에 링크를 붙였을 때[^\n]*-->\s*\n/gm];
  return cut.reduce((s, re) => s.replace(re, ""), html);
}

// 앱에 담은 사전 파일 이름을 js/data/packed.js 의 빈 목록에 채운다(웹은 빈 목록 그대로)
export function withPacked(js, names) {
  const out = js.replace("new Set([])", `new Set(${JSON.stringify([...names].sort())})`);
  if (out === js) throw new Error("js/data/packed.js 에서 채울 자리(new Set([]))를 못 찾음");
  return out;
}

async function list(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...await list(p)); else out.push(p);
  }
  return out;
}

export async function make() {
  await rm(OUT, { recursive: true, force: true });
  for (const item of KEEP) {
    const to = join(OUT, item);
    await mkdir(dirname(to), { recursive: true });
    await cp(join(SRC, item), to, { recursive: true, filter: (p) => !/README\.md$/.test(p) });
  }
  // 아이폰의 앱 껍데기는 .mjs 를 자바스크립트로 알려 주지 않을 수 있다 → 같은 파일을 .js 이름으로(config.js MEDIAPIPE_FILE)
  await cp(join(SRC, VISION, "vision_bundle.mjs"), join(OUT, VISION, "vision_bundle.js"));
  await writeFile(join(OUT, "index.html"), forApp(await readFile(join(SRC, "index.html"), "utf8")));
  // 사전 그림 전부와 1단계 대화 영상(../media, 고치지 않은 사전 파일) → 켜자마자 나오고, 인터넷이 없어도 그림은 보인다
  await cp(join(here, "../media"), join(OUT, "media/sldict"), { recursive: true, filter: (p) => !/README\.md$/.test(p) });
  const packed = join(OUT, "js/data/packed.js");
  await writeFile(packed, withPacked(await readFile(packed, "utf8"), await readdir(join(OUT, "media/sldict"))));
  await cp(join(here, "../old.html"), join(OUT, "old.html"));      // 폰의 화면 부품(WebView)이 너무 오래됐을 때 대신 뜨는 쪽
  await writeFile(join(OUT, "licenses.html"), await licensePage());   // 정보·출처 → 오픈소스 라이선스(앱에만 있음)
  const files = await list(OUT);
  let bytes = 0;
  for (const f of files) bytes += (await stat(f)).size;
  return { files: files.map((f) => relative(OUT, f)).sort(), bytes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { files, bytes } = await make();
  console.log(`www: 파일 ${files.length}개, ${(bytes / 1024 / 1024).toFixed(1)}MB`);
}
