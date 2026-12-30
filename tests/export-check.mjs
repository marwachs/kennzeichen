import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const dist = new URL("../dist", import.meta.url).pathname;
if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/ fehlt. Bitte zuerst npm run build ausführen.");
  process.exit(1);
}

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
};

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  let file = join(dist, decodeURIComponent(url.pathname));
  if (url.pathname === "/" || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(dist, "index.html");
  }
  try {
    const body = readFileSync(file);
    res.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const chromeCandidates = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const chromePath = chromeCandidates.find((path) => existsSync(path));
const browser = await chromium.launch({
  ...(chromePath ? { executablePath: chromePath } : {}),
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__kz && document.fonts.status === "loaded");

  const checks = await page.evaluate(async () => {
    const input = window.__kz.state;
    const kinds = [
      ["decal-256", 256, 256, true],
      ["decal-128", 128, 128, true],
      ["plate-420x100", 420, 100, false],
      ["plate-420x200", 420, 200, true],
    ];
    const out = [];
    for (const [kind, w, h, transparent] of kinds) {
      const canvas = window.__kz.compose(input, kind);
      const ctx = canvas.getContext("2d");
      const corner = ctx.getImageData(0, 0, 1, 1).data;
      const mid = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
      out.push({
        kind,
        width: canvas.width,
        height: canvas.height,
        expectW: w,
        expectH: h,
        cornerAlpha: corner[3],
        midAlpha: mid[3],
        transparent,
      });
    }
    return out;
  });

  let failed = false;
  for (const c of checks) {
    const sizeOk = c.width === c.expectW && c.height === c.expectH;
    const transOk = c.transparent ? c.cornerAlpha === 0 && c.midAlpha === 255 : c.midAlpha === 255;
    if (!sizeOk || !transOk) {
      failed = true;
      console.error("FAIL", c);
    } else {
      console.log("OK", c.kind, `${c.width}x${c.height}`, "cornerA", c.cornerAlpha);
    }
  }

  const visual = await page.evaluate(async () => {
    const input = window.__kz.state;
    const plate = window.__kz.compose(input, "plate-420x100");
    const ctx = plate.getContext("2d");
    const { width, height } = plate;
    const data = ctx.getImageData(0, 0, width, height).data;
    const pix = (x, y) => {
      const i = (y * width + x) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
    let charTop = height;
    let charBot = 0;
    for (let y = 6; y < height - 6; y += 1) {
      let dark = 0;
      for (let x = 80; x < width - 20; x += 1) {
        const [r, g, b] = pix(x, y);
        if (r < 50 && g < 50 && b < 50) dark += 1;
      }
      if (dark > 10) {
        charTop = Math.min(charTop, y);
        charBot = Math.max(charBot, y);
      }
    }
    const border = pix(Math.floor(width / 2), 1);
    const decal = window.__kz.compose(input, "decal-256");
    const dctx = decal.getContext("2d");
    const d = dctx.getImageData(0, 0, 256, 256).data;
    const alpha = (x, y) => d[(y * 256 + x) * 4 + 3];
    let left = 256;
    let right = 0;
    for (let y = 0; y < 256; y += 1) {
      for (let x = 0; x < 256; x += 1) {
        if (alpha(x, y) > 20) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
    }
    return {
      charHeight: charBot - charTop + 1,
      charFrac: (charBot - charTop + 1) / height,
      borderDark: border[0] < 40 && border[1] < 40 && border[2] < 40,
      decalSpan: right - left + 1,
    };
  });

  const seal = await page.evaluate(() => {
    const canvas = window.__kz.compose({
      ...window.__kz.state,
      district: "M",
      letters: "XY",
      digits: "12",
      kind: "normal",
      state: "Bayern",
    }, "plate-420x100");
    const ctx = canvas.getContext("2d");
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let colorful = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (b > 120 && b > r + 30 && b > g + 10) colorful += 1;
    }
    return colorful;
  });

  if (visual.charFrac < 0.62 || !visual.borderDark || visual.decalSpan < 250 || seal < 40) {
    failed = true;
    console.error("FAIL visual", visual, "seal", seal);
  } else {
    console.log("OK visual", visual, "sealColors", seal);
  }

  const preview = await page.locator("#preview").boundingBox();
  if (!preview || preview.width < 200) {
    failed = true;
    console.error("FAIL preview too small", preview);
  } else {
    console.log("OK mobile preview", Math.round(preview.width), "x", Math.round(preview.height));
  }

  if (failed) process.exit(1);
} finally {
  await browser.close();
  server.close();
}
