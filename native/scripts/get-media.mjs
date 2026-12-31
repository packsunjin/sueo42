// 앱에 담을 사전 그림과 1단계 대화 영상을 사전 사이트에서 받아 ../media 에 둔다(고치지 않고 그대로). 이미 있는 것은 다시 받지 않는다.
// 앱을 만드는 명령(npm run android · ios · sync)이 먼저 부른다. 그림(.jpg)은 저장소에 있고, 영상(.mp4)은 저장소에 넣지 않으므로 처음 만들 때 여기서 받는다.
// 못 받아도 앱은 만들어진다(그 영상은 앱에서 사전 사이트로 이어서 보여 줌). 대화 자료를 바꿔 새 그림이 생겼으면 media/ 도 같이 저장소에 넣는다
import { execFile } from "node:child_process";
import { mkdir, readFile, readdir, rename, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const here = dirname(fileURLToPath(import.meta.url)), SRC = join(here, "../../sueo42");
export const MEDIA = join(here, "../media");
const load = (f) => import(pathToFileURL(join(SRC, f)).href);

// 필요한 파일: 이름 → 사전 주소
export async function wanted() {
  const W = await load("js/data/words.js"), T = await load("js/data/talk.js"), S = await load("js/data/scenes.js");
  const words = W.wordsFromCSV(await readFile(join(SRC, "data/words.csv"), "utf8"));
  const signs = [...words, ...T.EXTRA, ...T.REAL];
  const first = S.stageScene(1).turns.map((x) => T.realById(x.real)).filter(Boolean);      // 처음 켠 사람이 만나는 1단계 상대 말
  const urls = [...signs.map(W.thumbOf), ...[...T.LETTERS, ...T.NUMBERS].flatMap((x) => [x.photo, x.small, W.thumbOf(x)]), ...first.map((x) => x.video)];
  return new Map(urls.filter(Boolean).map((u) => [u.split("/").pop(), u]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = promisify(execFile), all = await wanted();
  await mkdir(MEDIA, { recursive: true });
  const have = new Set(await readdir(MEDIA));
  const todo = [...all].filter(([name]) => !have.has(name)), bad = [];
  const one = async ([name, url]) => {
    const tmp = join(MEDIA, `${name}.part`);
    try {
      await run("curl", ["-sf", "--retry", "3", "--max-time", "90", "-o", tmp, url]);
      const head = (await readFile(tmp)).subarray(0, 12);
      const ok = name.endsWith(".mp4") ? head.subarray(4, 8).toString("latin1") === "ftyp" : head[0] === 0xff && head[1] === 0xd8;
      if (!ok) throw new Error("그림·영상 파일이 아님");
      await rename(tmp, join(MEDIA, name));
    } catch (e) { await rm(tmp, { force: true }); bad.push(`${name} ${String(e.message).split("\n")[0].slice(0, 80)}`); }
  };
  for (let i = 0; i < todo.length; i += 6) await Promise.all(todo.slice(i, i + 6).map(one));      // 사전 사이트에 부담이 안 되게 6개씩
  console.log(`필요한 파일 ${all.size}개, 새로 받은 것 ${todo.length - bad.length}개${bad.length ? `\n못 받은 것 ${bad.length}개:\n${bad.join("\n")}` : ""}`);
  const extra = (await readdir(MEDIA)).filter((n) => !all.has(n) && n !== "README.md");
  if (extra.length) console.log(`이제 안 쓰는 파일 ${extra.length}개: ${extra.join(", ")}`);
}
