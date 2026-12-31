// 앱에 든 오픈소스의 라이선스 원문을 한 쪽(licenses.html)으로 모은다(정보·출처 맨 아래에서 열림). 원문은 받은 그대로, 글자가 똑같은 것끼리 묶는다.
// 앱을 만들 때마다 새로 만들어지므로 부품을 더하거나 버전을 바꿔도 따로 고칠 것이 없다(안드로이드 부품만 ANDROID 에 적음)
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const NATIVE = join(dirname(fileURLToPath(import.meta.url)), "..");
const WEB = join(NATIVE, "../sueo42");
const APACHE = "vendor/LICENSE-tfjs.txt";
// 화면에 쓰는 것(vendor/). 버전·출처는 sueo42/vendor/SOURCES.md
const SCREEN = [
  ["MediaPipe Tasks Vision 0.10.14 · 손·몸·얼굴 모델", "Apache License 2.0", "vendor/LICENSE-mediapipe.txt"],
  ["TensorFlow.js 4.22.0", "Apache License 2.0", APACHE],
  ["Pretendard 1.3.9", "SIL Open Font License 1.1", "vendor/pretendard-variable@1.3.9/LICENSE.txt"],
  ["Outfit 5.3.0", "SIL Open Font License 1.1", "vendor/outfit@5.3.0/LICENSE.txt"],
  ["Astryx Butter 0.7.16", "MIT License", "vendor/astryx-theme-butter@0.7.16/LICENSE.txt"],
];
// 안드로이드 앱에만 들어가는 구글·젯브레인 부품(native/android/variables.gradle)
const ANDROID = ["AndroidX 라이브러리 (안드로이드 앱)", "Kotlin 표준 라이브러리·coroutines (안드로이드 앱)"];

// 받은 꾸러미 안에 원문이 없고 주소만 적힌 것(@capacitor/filesystem 이 데려오는 부품)
const LINKED = [["IONFilesystem 2.0.0 (안드로이드 앱) · 2.0.1 (아이폰 앱)", "https://github.com/ionic-team/ion-android-filesystem/blob/main/LICENSE"]];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function licenses() {
  const out = [];
  for (const [name, kind, file] of SCREEN) out.push({ name, kind, text: await readFile(join(WEB, file), "utf8") });
  for (const name of ANDROID) out.push({ name, kind: "Apache License 2.0", text: await readFile(join(WEB, APACHE), "utf8") });
  const { dependencies } = JSON.parse(await readFile(join(NATIVE, "package.json"), "utf8"));
  for (const id of Object.keys(dependencies)) {
    const dir = join(NATIVE, "node_modules", id), { version, license } = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
    if (license !== "MIT") throw new Error(`${id} 의 라이선스가 MIT 가 아님(${license}) → 조건을 보고 이 파일을 고친다`);
    out.push({ name: `${id} ${version}`, kind: "MIT License", text: await readFile(join(dir, "LICENSE"), "utf8") });
  }
  return out;
}

// 겉모습은 privacy.html 의 것(머리말·모양)을 그대로 빌린다
export async function licensePage() {
  const privacy = await readFile(join(WEB, "privacy.html"), "utf8"), groups = new Map();
  for (const l of await licenses()) { const g = groups.get(l.text) || groups.set(l.text, { kind: l.kind, names: [], text: l.text }).get(l.text); g.names.push(l.name); }
  const title = "오픈소스 라이선스";
  const head = privacy.slice(privacy.indexOf("<head>"), privacy.indexOf("</head>"))
    .replace(/<title>[^<]*<\/title>/, `<title>수어42 ${title}</title>`).replace(/\s*<meta name="description"[^>]*>/, "")
    .replace("</style>", `  .doc h2 { font-size: 16px; line-height: 1.5; overflow-wrap: anywhere; }
    .doc summary { margin-top: 8px; padding: 10px 0 2px; color: var(--ink-2); cursor: pointer; }
    .doc pre { margin: 10px 0 0; font: 12px/1.55 var(--font); white-space: pre-wrap; overflow-wrap: anywhere; }
  </style>`);
  const back = privacy.match(/<a class="btn-back"[\s\S]*?<\/a>/)[0];
  const body = [...groups.values()].map((g) => `  <section>
    <h2>${g.names.map(esc).join("<br>")}</h2>
    <details><summary>${esc(g.kind)}</summary><pre>${esc(g.text.trim())}</pre></details>
  </section>`).concat(LINKED.map(([name, url]) => `  <section>
    <h2>${esc(name)}</h2>
    <p><a href="${url}" target="_blank" rel="noopener">만든 곳에서 라이선스 보기</a></p>
  </section>`)).join("\n");
  return `<!doctype html>\n<html lang="ko">\n${head}</head>\n<body>\n<main class="doc">\n  <header class="screen-head">\n    ${back}\n    <h1>${title}</h1>\n  </header>\n${body}\n</main>\n</body>\n</html>\n`;
}
