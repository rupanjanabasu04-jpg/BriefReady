// Pack the prerendered Next.js guest page and its hashed chunks with the API handlers.
// Keep the output separate from dist/review.js, which is shared application source.
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
import config from "../next.config.mjs";
const headers = Object.fromEntries(
  (await config.headers())[0].headers.map((h) => [h.key, h.value]),
);
const assets = {};
for (const file of readdirSync(".next/static", { recursive: true })) {
  const type = { webp: "image/webp", js: "text/javascript", css: "text/css", woff2: "font/woff2" }[
    file.split(".").pop()
  ];
  if (!type || !file.includes(".")) continue;
  const key = "/_next/static/" + file.replaceAll("\\", "/");
  assets[key] = [type, readFileSync(".next/static/" + file, "base64")];
}
assets["/"] = [
  "text/html; charset=utf-8",
  readFileSync(".next/server/app/index.html", "base64"),
];
await build({
  entryPoints: ["hosting/worker.js"],
  outfile: "hosting/output/server/index.js",
  format: "esm",
  platform: "browser",
  target: "es2022",
  bundle: true,
  minify: true,
  banner: {
    js:
      "const files=" +
      JSON.stringify(assets) +
      ",security=" +
      JSON.stringify(headers) +
      ";",
  },
});
