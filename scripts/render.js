// Renders the card set to 1080x1350 PNGs (Instagram 4:5):
//   cover ("No.N" + title)  ->  text pages (poem lines)  ->  follow card
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { ROOT, config, resolveContent, slideCount } = require("./lib");

const W = 1080;
const H = 1350;

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Optional user assets: assets/background.(jpg|png), assets/avatar.(jpg|png)
function assetDataUri(base) {
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    const f = path.join(ROOT, "assets", `${base}.${ext}`);
    if (fs.existsSync(f)) {
      const mime = ext === "jpg" ? "jpeg" : ext;
      return `data:image/${mime};base64,${fs.readFileSync(f).toString("base64")}`;
    }
  }
  return null;
}

// Paper-like texture generated with SVG noise (used when assets/background.* is absent)
function paperTexture() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <filter id="a" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.016" numOctaves="6" seed="11"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.66  0 0 0 0 0.60  0 0 0 0 0.48  0 0 0 1.25 -0.5"/>
  </filter>
  <filter id="b" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.72  0 0 0 0 0.66  0 0 0 0 0.55  0 0 0 1.4 -0.6"/>
  </filter>
  <filter id="c" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="2"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0.9 -0.35"/>
  </filter>
  <rect width="100%" height="100%" fill="#f3f0e9"/>
  <rect width="100%" height="100%" filter="url(#a)" opacity="0.34"/>
  <rect width="100%" height="100%" filter="url(#b)" opacity="0.2"/>
  <rect width="100%" height="100%" filter="url(#c)" opacity="0.42"/>
</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const bgUri = assetDataUri("background");
const BG = bgUri ? `url("${bgUri}")` : paperTexture();
const avatarUri = assetDataUri("avatar");
const ctaBgUri = assetDataUri("cta-background");

const fontPath = path.join(__dirname, "..", "assets", "fonts", "NanumGothic-Regular.ttf");
const fontFace = fs.existsSync(fontPath)
  ? `@font-face { font-family: "NanumGothicLocal"; src: url(data:font/ttf;base64,${fs.readFileSync(fontPath).toString("base64")}) format("truetype"); font-weight: 100 900; }`
  : "";
const FONT = `"NanumGothicLocal", "Nanum Gothic", "NanumGothic", "Noto Sans CJK KR", sans-serif`;

const baseCss = `
  ${fontFace}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${H}px; }
  body { font-family: ${FONT}; word-break: keep-all; color: #3a3631; }
  .card { position: relative; width: ${W}px; height: ${H}px; background: ${BG}; background-size: cover; overflow: hidden; }
  .counter { position: absolute; bottom: 52px; left: 0; right: 0; text-align: center; font-size: 23px;
             letter-spacing: 0.22em; color: #8d867c; font-weight: 400; }
  .handle { position: absolute; bottom: 46px; right: 50px; font-size: 29px; color: #8d867c; font-weight: 400; letter-spacing: 0.02em; }
`;

function footer(index, total, light = false) {
  const cls = light ? ' style="color:#e9e4da"' : "";
  return `<div class="counter"${cls}>${index + 1} / ${total}</div><div class="handle"${cls}>${esc(config.handle)}</div>`;
}

function coverHtml(data, total) {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${baseCss}
    .wrap { position: absolute; left: 144px; right: 100px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; padding-top: 54px; }
    .no { -webkit-text-stroke: 0.4px #3a3631; font-size: 40px; font-weight: 400; letter-spacing: 0.04em; color: #3a3631; }
    .title { -webkit-text-stroke: 0.5px #2f2d2a; margin-top: 38px; font-size: 48px; font-weight: 400; line-height: 1.7; color: #2f2d2a; letter-spacing: 0.05em; word-spacing: 0.38em; }
  </style></head><body><div class="card">
    <div class="wrap"><div class="no">No.${data.no}</div><div class="title">${esc(data.title)}</div></div>
    ${footer(0, total)}
  </div></body></html>`;
}

function pageHtml(text, index, total) {
  const lines = text.split("\n").map((l) => (l.trim() ? esc(l) : "&nbsp;")).join("<br>");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${baseCss}
    .wrap { position: absolute; left: 130px; right: 70px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; padding-top: 54px; }
    .txt { -webkit-text-stroke: 0.5px #3b3835; font-size: 38px; font-weight: 400; line-height: 1.96; letter-spacing: 0.05em; word-spacing: 0.38em; color: #3b3835; }
  </style></head><body><div class="card">
    <div class="wrap"><div class="txt">${lines}</div></div>
    ${footer(index, total)}
  </div></body></html>`;
}

function followHtml(index, total) {
  const [h1, h2] = config.ctaHeading;
  const avatar = avatarUri
    ? `<img class="av" src="${avatarUri}">`
    : `<div class="av ph">la</div>`;
  const cardBg = ctaBgUri ? `url("${ctaBgUri}")` : BG;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${baseCss}
    .card { background: ${cardBg}; background-size: cover; background-position: center; }
    .shade { position: absolute; inset: 0; background: rgba(46, 41, 36, ${ctaBgUri ? 0.5 : 0.66}); }
    .head { position: absolute; left: 0; right: 0; top: 470px; text-align: center; color: #fff; font-size: 52px; font-weight: 400; line-height: 1.55; letter-spacing: 0.01em; }
    .box { position: absolute; left: 90px; right: 90px; top: 700px; height: 176px; background: #fff; border-radius: 30px;
           display: flex; align-items: center; padding: 0 36px; box-shadow: 0 10px 40px rgba(0,0,0,0.18); }
    .av { width: 106px; height: 106px; border-radius: 50%; object-fit: cover; flex: none; }
    .av.ph { background: #2f2b27; color: #f2eee6; display: flex; align-items: center; justify-content: center; font-size: 44px; font-weight: 400; letter-spacing: 0.02em; }
    .meta { margin-left: 28px; flex: 1; min-width: 0; }
    .nm { font-size: 37px; font-weight: 500; color: #2a2622; letter-spacing: 0.01em; }
    .tg { margin-top: 8px; font-size: 27px; color: #6f6a63; font-weight: 400; letter-spacing: 0.01em; }
    .btn { flex: none; background: #3b6ef0; color: #fff; font-size: 30px; font-weight: 500; padding: 20px 44px; border-radius: 18px; letter-spacing: 0.01em; }
  </style></head><body><div class="card">
    <div class="shade"></div>
    <div class="head">${esc(h1)}<br>${esc(h2)}</div>
    <div class="box">${avatar}<div class="meta"><div class="nm">${esc(config.profileName)}</div><div class="tg">${esc(config.tagline)}</div></div><div class="btn">${esc(config.ctaButton)}</div></div>
    ${footer(index, total, true)}
  </div></body></html>`;
}

async function main() {
  const { id, data } = resolveContent();
  const outDir = path.join(ROOT, "images", id);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const total = slideCount(data);
  const htmls = [coverHtml(data, total)];
  data.pages.forEach((p, i) => htmls.push(pageHtml(p, i + 1, total)));
  htmls.push(followHtml(total - 1, total));

  // CHROME_PATH is optional (for local testing only); Actions uses Playwright's Chromium.
  const browser = await chromium.launch(
    process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}
  );
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (let i = 0; i < htmls.length; i++) {
    await page.setContent(htmls[i], { waitUntil: "load" });
    const file = path.join(outDir, `${String(i + 1).padStart(2, "0")}.png`);
    await page.screenshot({ path: file, type: "png" });
    console.log("rendered", path.relative(ROOT, file));
  }
  await browser.close();
  console.log(`done: ${htmls.length} slides -> images/${id}/`);
}

main().catch((e) => {
  console.error("RENDER ERROR:", e.message);
  process.exit(1);
});
