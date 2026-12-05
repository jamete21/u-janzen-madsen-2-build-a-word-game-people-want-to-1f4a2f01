// MASHUP! — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with the dossier library.
// Run it with Node as:  MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Written from scratch for this entry; it only uses the Node standard
// library plus the vendored dossier library at ./vendor/makefun-game.ts.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  // Resolve the repository from this file's own location: the grader runs
  // with working directory / (never /bot), so process.cwd() is useless here.
  const here = dirname(fileURLToPath(import.meta.url));

  // /output is a mount point in the grader: never remove it, and never
  // remove entries inside it either — it starts empty, and cpSync preserves
  // the read-only modes of the copied files, so a clear step would fail
  // with EACCES on a re-run (like the house starter, just mkdir + copy).
  mkdirSync(outDir, { recursive: true });

  for (const folder of ["game", "screenshots"]) {
    const src = join(here, folder);
    if (!existsSync(src)) {
      throw new Error(`missing ${folder}/ next to main.ts`);
    }
    cpSync(src, join(outDir, folder), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error("dossier refused:");
      for (const line of err.message.split("\n")) console.error("  " + line);
      if (err.limit) console.error("  limit: " + err.limit);
      process.exit(1);
    }
    throw err;
  }

  writeFileSync(join(outDir, "dossier.json"), dossier);
  const indexPath = join(outDir, "game", "index.html");
  if (!existsSync(indexPath)) throw new Error("hand-in failed: game/index.html missing from output");
  console.log(`wrote ${join(outDir, "dossier.json")} (${dossier.length} bytes)`);
  console.log(`caps: text ${caps.text_max_bytes} bytes, dossier max ${DOSSIER_MAX_BYTES}, ` +
    `images max ${DOSSIER_MAX_IMAGES}, index.html max ${INDEX_HTML_MAX_BYTES}, ` +
    `path max ${GAME_PATH_MAX_BYTES}`);
}

main();
