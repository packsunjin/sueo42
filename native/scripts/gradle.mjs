// 안드로이드 앱 만들기(gradle)를 컴퓨터에 맞게 부른다: 윈도우는 gradlew.bat, 맥·리눅스는 ./gradlew.   쓰는 법: node scripts/gradle.mjs assembleDebug
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const win = process.platform === "win32";
const made = spawnSync(win ? ".\\gradlew.bat" : "./gradlew", process.argv.slice(2), { cwd: fileURLToPath(new URL("../android/", import.meta.url)), stdio: "inherit", shell: win });
if (made.error) console.error(made.error.message);
process.exit(made.status ?? 1);
