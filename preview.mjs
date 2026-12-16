import { build } from "esbuild";
import fs from "node:fs";
import postcss from "postcss";
import tw from "@tailwindcss/postcss";
let js = (
  await build({
    stdin: {
      contents:
        "import {createRoot} from 'react-dom/client';import App from './app/page';createRoot(document.getElementById('root')).render(<App/>)",
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.NEXT_PUBLIC_SUPABASE_URL": "undefined",
      "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": "undefined",
    },
    plugins: [
      {
        name: "demo",
        setup(b) {
          b.onLoad({ filter: /store.ts$/ }, ({ path }) => ({
            loader: "ts",
            contents: fs
              .readFileSync(path, "utf8")
              .replace(
                /export const demo[\s\S]*?(?=export function vocabulary)/,
                "export const demo = true;\n",
              ),
          }));
        },
      },
    ],
    write: false,
    bundle: true,
    minify: true,
    jsx: "automatic",
  })
).outputFiles[0].text;
let css = (
  await postcss([tw()]).process(fs.readFileSync("app/style.css", "utf8"), {
    from: "app/style.css",
  })
).css;
for (let font of ["outfit", "plus-jakarta-sans"])
  css +=
    "@font-face{font-weight:100 900;font-family:'" +
    (font === "outfit" ? "Outfit" : "Plus Jakarta Sans") +
    " Variable';src:url(data:font/woff2;base64," +
    fs.readFileSync(
      "node_modules/@fontsource-variable/" +
        font +
        "/files/" +
        font +
        "-latin-wght-normal.woff2",
      "base64",
    ) +
    ")}";
let body =
  "<style>" +
  css +
  '</style><div id="root"></div><script>' +
  js.replace(/<\/script/gi, "<\\/script") +
  "</script>";
let assets = {};
for (let f of fs.readdirSync("public"))
  assets["/" + f] =
    "data:image/webp;base64," + fs.readFileSync("public/" + f, "base64");
body = body
  .replaceAll("/sunset.webp", assets["/sunset.webp"])
  .replaceAll("/spring.webp", assets["/spring.webp"])
  .replaceAll("/art3.webp", assets["/art3.webp"]);
fs.writeFileSync(
  "../Anime-Archive-Preview.html",
  '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Anime Archive · Development preview</title><script>window.previewAssets=' +
    JSON.stringify(assets) +
    "</script>" +
    body +
    "</html>",
);
