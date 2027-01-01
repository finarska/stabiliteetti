// Kokoaa lähteet yhdeksi tiedostoksi: node lahde/build.mjs
import { readFileSync as r, writeFileSync } from "node:fs";
const d = new URL("./", import.meta.url), t = (f) => r(new URL(f, d), "utf8");
const font = (s, w, u) => `@font-face{font-family:"IBM Plex Sans";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${r(new URL(`fontit/ibm-plex-sans-${s}-${w}-normal.woff2`, d)).toString("base64")}) format("woff2");unicode-range:${u}}`;
const fonts = [400, 600].flatMap((w) => [font("latin", w, "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"), font("greek", w, "U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF")]).join("\n");
const put = { "/*TYYLI*/": t("tyyli.css").replace("/*FONTIT*/", () => fonts), "/*ENGINE*/": t("kehys.js") + t("engine.js") + t("mitoitus.js"), "/*LISAT*/": t("lisat.js"), "/*MALLI3D*/": t("malli3d.js"), "/*SAMPLE*/": JSON.stringify(JSON.parse(t("sample.json"))) };
let h = t("page.html");
for (const [k, v] of Object.entries(put)) { if (h.split(k).length !== 2) throw new Error(k); h = h.replace(k, () => v); }
writeFileSync(new URL("../index.html", d), h);
