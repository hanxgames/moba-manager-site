// @ts-check
/**
 * Remove images from dist/_astro that no built file references.
 *
 * The site looks game images up by path (import.meta.glob in src/lib/game.ts), so every file under src/assets/game
 * is part of the module graph and Astro copies its original into dist/_astro. Astro deletes an original only after it
 * has been transformed at least once, so files that are never shown stay behind (tens of MB). After the build this
 * scans every text output (HTML, CSS, JS, XML, manifest) for "_astro/<file>" and deletes image files nobody points to.
 */
import { readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEXT = /\.(html|css|js|mjs|json|webmanifest|xml|txt|svg)$/i;
const IMAGE = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

/** @param {{ assetsDir?: string }} [options] @returns {import('astro').AstroIntegration} */
export default function pruneAssets(options = {}) {
  const assetsDirName = options.assetsDir ?? '_astro';
  return {
    name: 'prune-unreferenced-images',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const assetsDir = join(root, assetsDirName);
        const refs = new Set();
        const pattern = new RegExp(String.raw`${assetsDirName}/([\w.-]+)`, 'g');
        for (const file of walk(root)) {
          if (!TEXT.test(file)) continue;
          for (const m of readFileSync(file, 'utf8').matchAll(pattern)) refs.add(m[1]);
        }
        let count = 0;
        let bytes = 0;
        for (const name of readdirSync(assetsDir)) {
          const path = join(assetsDir, name);
          if (!IMAGE.test(name) || refs.has(name) || !statSync(path).isFile()) continue;
          bytes += statSync(path).size;
          unlinkSync(path);
          count++;
        }
        logger.info(`removed ${count} unreferenced images (${(bytes / 1048576).toFixed(1)} MB)`);
      },
    },
  };
}
