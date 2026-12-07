// Publishes the rendered slides as an Instagram carousel via the Graph API.
// Required env: IG_USER_ID, IG_ACCESS_TOKEN, GITHUB_REPOSITORY (set automatically in Actions)
// Optional env: DRY_RUN=true (validate only, do not post), CONTENT_FILE
const fs = require("fs");
const path = require("path");
const { ROOT, config, resolveContent, slideCount } = require("./lib");

const GRAPH = process.env.GRAPH_VERSION || config.graphVersion;
const IG_ID = process.env.IG_USER_ID;
const TOKEN = process.env.IG_ACCESS_TOKEN;
const REPO = process.env.GITHUB_REPOSITORY;
const DRY = String(process.env.DRY_RUN || "").toLowerCase() === "true";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function graph(method, endpoint, params = {}) {
  const url = new URL(`https://graph.facebook.com/${GRAPH}/${endpoint}`);
  const opts = { method, headers: { Authorization: `Bearer ${TOKEN}` } };
  if (method === "GET") {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  } else {
    opts.headers["Content-Type"] = "application/x-www-form-urlencoded";
    opts.body = new URLSearchParams(params).toString();
  }
  const res = await fetch(url, opts);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const e = json.error || {};
    // Never print the token; print only Meta's error details.
    throw new Error(
      `Meta API 오류 (${method} ${endpoint}) HTTP ${res.status}: ` +
        `${e.message || "unknown"} [code ${e.code ?? "-"}, subcode ${e.error_subcode ?? "-"}]`
    );
  }
  return json;
}

async function waitForUrl(url, tries = 30) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(url, { method: "GET" }).catch(() => null);
    if (res && res.ok) return;
    await sleep(6000);
  }
  throw new Error(`이미지 주소가 열리지 않습니다 (3분 대기): ${url}`);
}

async function waitContainer(id, label) {
  for (let i = 0; i < 40; i++) {
    const r = await graph("GET", id, { fields: "status_code" });
    if (r.status_code === "FINISHED") return;
    if (r.status_code === "ERROR" || r.status_code === "EXPIRED") {
      throw new Error(`${label} 처리 실패: status_code=${r.status_code}`);
    }
    await sleep(3000);
  }
  throw new Error(`${label} 처리 시간 초과`);
}

async function main() {
  const { id, data } = resolveContent();
  const postedFile = path.join(ROOT, "posted", `${id}.json`);
  if (fs.existsSync(postedFile)) {
    console.log(`이미 게시된 콘텐츠입니다 (${id}). 건너뜁니다.`);
    return;
  }

  const dir = path.join(ROOT, "images", id);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".png")).sort() : [];
  const expected = slideCount(data);
  if (files.length !== expected) {
    throw new Error(`렌더된 이미지(${files.length}장)와 예상 장수(${expected}장)가 다릅니다. render를 먼저 실행하세요.`);
  }

  if (DRY) {
    console.log(`[DRY RUN] 검증 통과. ${files.length}장, 캡션 ${data.caption.length}자. 게시하지 않습니다.`);
    return;
  }

  if (!IG_ID || !TOKEN) throw new Error("IG_USER_ID / IG_ACCESS_TOKEN 이 설정되지 않았습니다 (GitHub Secrets 확인).");
  if (!REPO) throw new Error("GITHUB_REPOSITORY 환경변수가 없습니다.");

  const base = `https://raw.githubusercontent.com/${REPO}/${config.branch}/images/${id}`;
  const urls = files.map((f) => `${base}/${f}`);
  console.log("이미지 공개 주소 확인 중...");
  for (const u of urls) await waitForUrl(u);

  console.log("슬라이드 컨테이너 생성 중...");
  const children = [];
  for (let i = 0; i < urls.length; i++) {
    const r = await graph("POST", `${IG_ID}/media`, { image_url: urls[i], is_carousel_item: "true" });
    children.push(r.id);
    console.log(`  ${i + 1}/${urls.length} 생성`);
  }
  for (let i = 0; i < children.length; i++) await waitContainer(children[i], `슬라이드 ${i + 1}`);

  console.log("캐러셀 컨테이너 생성 중...");
  const carousel = await graph("POST", `${IG_ID}/media`, {
    media_type: "CAROUSEL",
    children: children.join(","),
    caption: data.caption,
  });
  await waitContainer(carousel.id, "캐러셀");

  console.log("게시 중...");
  const pub = await graph("POST", `${IG_ID}/media_publish`, { creation_id: carousel.id });

  fs.mkdirSync(path.dirname(postedFile), { recursive: true });
  fs.writeFileSync(
    postedFile,
    JSON.stringify({ id, mediaId: pub.id, postedAt: new Date().toISOString(), slides: files.length }, null, 2) + "\n"
  );
  console.log(`게시 완료. media id: ${pub.id}`);
}

main().catch((e) => {
  console.error("PUBLISH ERROR:", e.message);
  process.exit(1);
});
