import { readFile, mkdir, writeFile } from "node:fs/promises";

const read = path => readFile(new URL(`../${path}`, import.meta.url));
const [html, css, model, portal] = await Promise.all(["index.html", "src/portal.css", "src/model.js", "src/portal.js"].map(read));
const script = `${String(model).replace(/^export /gm, "")}\n${String(portal).replace(/^import \{[\s\S]*?\} from '\.\/model\.js';\s*/, "")}`;
let output = String(html)
  .replace(/<link rel="stylesheet" href="src\/portal\.css">/, () => `<style>${css}</style>`)
  .replace(/<script type="module" src="src\/portal\.js"><\/script>/, () => `<script type="module">${script}</script>`);

const scriptAssetUrls = {};
for (const asset of ["brand", "hero", "login", "mobile", "office", "query"]) {
  const data = (await read(`assets/${asset}.webp`)).toString("base64");
  const url = `data:image/webp;base64,${data}`;
  output = output.replaceAll(`assets/${asset}.webp`, url);
  scriptAssetUrls[asset] = url;
}

output = output.replace("assets/\u0024{image}.webp", () => `\u0024{(${JSON.stringify(scriptAssetUrls)})[image]}`);
await mkdir(new URL("../dist/", import.meta.url), { recursive: true });
await writeFile(new URL("../dist/index.html", import.meta.url), output);
