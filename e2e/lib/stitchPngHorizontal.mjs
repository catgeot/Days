import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/**
 * @param {string[]} paths left-to-right
 * @param {string} outPath
 */
export function stitchPngHorizontal(paths, outPath) {
  const images = paths.map((p) => PNG.sync.read(readFileSync(p)));
  const height = Math.max(...images.map((img) => img.height));
  const width = images.reduce((sum, img) => sum + img.width, 0);
  const out = new PNG({ width, height });

  let xOffset = 0;
  for (const img of images) {
    PNG.bitblt(img, out, 0, 0, img.width, img.height, xOffset, 0);
    xOffset += img.width;
  }
  writeFileSync(outPath, PNG.sync.write(out));
}