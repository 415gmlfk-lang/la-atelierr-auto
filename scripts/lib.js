// Shared helpers: date handling (KST), content loading, validation.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));

// "Today" in Korea time, as YYYY-MM-DD
function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// Total images = cover + text pages + final follow card
function slideCount(data) {
  return data.pages.length + 2;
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
  if (data.no === undefined || !Number.isInteger(data.no) || data.no < 1) {
    throw new Error("no(번호)는 1 이상의 정수여야 합니다. 예: 17");
  }
  if (!data.title || typeof data.title !== "string") throw new Error("title(제목)이 없습니다.");
  if (data.title.length > L.titleMax) {
    throw new Error(`title이 ${L.titleMax}자를 넘습니다 (${data.title.length}자).`);
  }
  if (!Array.isArray(data.pages)) throw new Error("pages 배열이 없습니다.");
  const n = data.pages.length;
  if (n < L.pagesMin || n > L.pagesMax) {
    throw new Error(`글귀 페이지는 ${L.pagesMin}~${L.pagesMax}장이어야 합니다 (현재 ${n}장).`);
  }
  data.pages.forEach((p, i) => {
    if (typeof p !== "string" || !p.trim()) throw new Error(`${i + 1}번째 페이지가 비어 있습니다.`);
    p.split("\n").forEach((line) => {
      if (line.length > L.lineMax) {
        throw new Error(
          `${i + 1}번째 페이지의 한 줄이 ${L.lineMax}자를 넘습니다 (${line.length}자): "${line}"\n` +
            `줄바꿈(\\n)으로 나눠 주세요.`
        );
      }
    });
  });
  if (!data.caption || typeof data.caption !== "string") throw new Error("caption이 없습니다.");
  if (data.caption.length > L.captionMax) {
    throw new Error(`caption이 ${L.captionMax}자를 넘습니다 (${data.caption.length}자).`);
  }
}

module.exports = { ROOT, config, todayKST, resolveContent, slideCount };
