import chokidar from "chokidar";
import esbuild from "esbuild";
import { ALL, writeChromeManifest, zipBuildArtifacts } from "./build.js";

const contexts = await Promise.all(ALL.map((opts) => esbuild.context(opts)));

const rebuildAll = async (ctxs) => {
  try {
    await Promise.all(ctxs.map((ctx) => ctx.rebuild()));
    writeChromeManifest();
    zipBuildArtifacts();
    console.log("✅ Build successful.");
  } catch (e) {
    console.error("❌ Build failed.", e);
  }
};

const watcherEventListener = async (ctxs) => {
  console.log("⌛️ Rebuilding...");
  return rebuildAll(ctxs);
};

await rebuildAll(contexts);

chokidar
  .watch(["src", "manifest.json"], { ignoreInitial: true })
  .on("add", () => watcherEventListener(contexts))
  .on("change", () => watcherEventListener(contexts))
  .on("unlink", () => watcherEventListener(contexts));
