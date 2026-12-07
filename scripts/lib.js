// Shared helpers: date handling (KST), content loading, validation.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));

// "Today" in Korea time, as YYYY-MM-DD
function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// Which content file to use: CONTENT_FILE env, else content/<today KST>.json
function resolveContent() {
  const override = (process.env.CONTENT_FILE || "").trim();
  const rel = override || path.join("content", `${todayKST()}.json`);
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) {
    throw new Error(`content path must be inside the repo: ${rel}`);
  }
  if (!fs.existsSync(file)) {
    throw new Error(
      `오늘 올릴 콘텐츠 파일이 없습니다: ${path.relative(ROOT, file)}\n` +
        `content/ 폴더에 해당 날짜 JSON을 먼저 만들어 주세요.`
    );
  }
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const id = path.basename(file, ".json"); // used for image folder + posted marker
  validate(data, id);
  return { file, id, data };
}

function validate(data, id) {
  const L = config.limits;
  if (!/^[A-Za-z0-9._-]+$/.test(id)) {
    throw new Error(`파일 이름에는 영문/숫자/._- 만 쓸 수 있습니다: ${id}`);
  }
  if (!Array.isArray(data.slides)) throw new Error("slides 배열이 없습니다.");
  const n = data.slides.length;
  if (n < L.slidesMin || n > L.slidesMax) {
    throw new Error(`슬라이드는 ${L.slidesMin}~${L.slidesMax}장이어야 합니다 (현재 ${n}장).`);
  }
  data.slides.forEach((s, i) => {
    if (!s.heading || typeof s.heading !== "string") {
      throw new Error(`${i + 1}번째 슬라이드에 heading이 없습니다.`);
    }
    if (s.heading.length > L.headingMax) {
      throw new Error(`${i + 1}번째 heading이 ${L.headingMax}자를 넘습니다 (${s.heading.length}자).`);
    }
    if (s.body && s.body.length > L.bodyMax) {
      throw new Error(`${i + 1}번째 body가 ${L.bodyMax}자를 넘습니다 (${s.body.length}자).`);
    }
  });
  if (!data.caption || typeof data.caption !== "string") throw new Error("caption이 없습니다.");
  if (data.caption.length > L.captionMax) {
    throw new Error(`caption이 ${L.captionMax}자를 넘습니다 (${data.caption.length}자).`);
  }
}

module.exports = { ROOT, config, todayKST, resolveContent };
