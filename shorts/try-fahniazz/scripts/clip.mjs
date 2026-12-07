// node scripts/clip.mjs <look> <seconds> [scale] [stillsOnly frames,..]: renders src/sandboxes/<look> to out/<look>.mp4
import path from "node:path"; import fs from "node:fs";
import { bundle } from "./lib/bundle.mjs";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
const [look, secs = "10", scaleArg = "2/3", stills] = process.argv.slice(2);
const scale = scaleArg.includes("/") ? scaleArg.split("/").reduce((a, b) => a / b) : +scaleArg;
const browserExecutable = process.env.CHROME_PATH || null, chromiumOptions = { gl: process.env.REMOTION_GL || "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve(`src/sandboxes/${look}/index.tsx`), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: "Look", browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000 });
fs.mkdirSync("out", { recursive: true });
const onBrowserLog = (l) => { if (l.type === "error") console.log("[browser]", l.text.slice(0, 200)); };
console.log(look, "frames:", composition.durationInFrames);
if (stills) { for (const f of stills.split(",").map(Number)) await renderStill({ composition, serveUrl, frame: f, output: `out/${look}_${f}.jpg`, imageFormat: "jpeg", scale, browserExecutable, chromiumOptions, onBrowserLog, timeoutInMilliseconds: 240000 }); }
else { const end = Math.min(composition.durationInFrames, Math.round(+secs * 30)) - 1;
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: `out/${look}.mp4`, frameRange: [0, end], scale, browserExecutable, chromiumOptions, concurrency: 2, onBrowserLog, timeoutInMilliseconds: 240000 }); }
console.log("done", look);
