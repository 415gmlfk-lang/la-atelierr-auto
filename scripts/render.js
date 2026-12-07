// Renders each slide of a content JSON to a 1080x1350 PNG (Instagram 4:5 portrait).
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { ROOT, config, resolveContent } = require("./lib");

const W = 1080;
const H = 1350;

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

function slideHtml(slide, index, total) {
  const isCover = index === 0;
  const isEnd = index === total - 1 && total > 2;
  const kind = isCover ? "cover" : isEnd ? "end" : "body";
  const counter = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${H}px; }
  body {
    background: #f4efe8; color: #2a2622;
    font-family: "Noto Sans CJK KR", "Noto Sans KR", "Pretendard", sans-serif;
    word-break: keep-all; overflow-wrap: break-word;
  }
  .card { position: relative; width: ${W}px; height: ${H}px; padding: 110px 100px; display: flex; flex-direction: column; }
  .top { display: flex; justify-content: space-between; font-size: 26px; letter-spacing: 0.18em; color: #8a7f74; }
  .main { flex: 1; display: flex; flex-direction: column; justify-content: center; }
  .rule { width: 72px; height: 5px; background: #b5593c; margin-bottom: 56px; }
  h1 { font-family: "Noto Serif CJK KR", "Noto Serif KR", serif; font-weight: 700; line-height: 1.28; letter-spacing: -0.01em; }
  p { margin-top: 48px; font-size: 40px; line-height: 1.7; color: #4a443d; }
  .foot { display: flex; justify-content: space-between; font-size: 26px; color: #8a7f74; letter-spacing: 0.06em; }
  .cover { background: #2a2622; color: #f4efe8; }
  .cover .top, .cover .foot { color: #b9aea1; }
  .cover h1 { font-size: 104px; }
  .cover p { color: #d8cfc3; font-size: 42px; }
  .body h1 { font-size: 72px; }
  .end { background: #b5593c; color: #fff8f0; }
  .end .top, .end .foot { color: #f2d3c6; }
  .end .rule { background: #fff8f0; }
  .end h1 { font-size: 88px; }
  .end p { color: #ffeadd; }
</style></head>
<body><div class="card ${kind}">
  <div class="top"><span>${esc(config.brand)}</span><span>${counter}</span></div>
  <div class="main">
    <div class="rule"></div>
    <h1>${esc(slide.heading)}</h1>
    ${slide.body ? `<p>${esc(slide.body)}</p>` : ""}
  </div>
  <div class="foot"><span>${esc(config.handle)}</span><span>${isEnd ? "저장하고 다시 보기" : ""}</span></div>
</div></body></html>`;
}

async function main() {
  const { id, data } = resolveContent();
  const outDir = path.join(ROOT, "images", id);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  // CHROME_PATH is optional (for local testing only); Actions uses Playwright's Chromium.
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  );
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const total = data.slides.length;
  for (let i = 0; i < total; i++) {
    await page.setContent(slideHtml(data.slides[i], i, total), { waitUntil: "load" });
    const file = path.join(outDir, `${String(i + 1).padStart(2, "0")}.png`);
    await page.screenshot({ path: file, type: "png" });
    console.log("rendered", path.relative(ROOT, file));
  }
  await browser.close();
  console.log(`done: ${total} slides -> images/${id}/`);
}

main().catch((e) => {
  console.error("RENDER ERROR:", e.message);
  process.exit(1);
});
