import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { promisify } from 'node:util';
import type { Config } from '../config';
import { HttpError } from './errors';

const run = promisify(execFile);

async function tool(path: string, args: string[]) {
  try {
    await run(path, args, { timeout: 180_000, windowsHide: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new HttpError(503, "The server can't convert slides yet. Ask your admin to install LibreOffice and Poppler (pdftoppm).");
    }
    throw new HttpError(422, "We couldn't read that file. Try saving it again as .pptx or PDF.");
  }
}

/**
 * Turn an uploaded .pptx/.ppt/.odp/.pdf into one PNG per slide (1920px wide), using LibreOffice then pdftoppm.
 * Returns the PNG file names inside outDir, in slide order. Animations and transitions are not kept.
 */
export async function convertToSlides(config: Config, file: string, outDir: string): Promise<string[]> {
  let pdf = file;
  if (extname(file).toLowerCase() !== '.pdf') {
    await tool(config.SOFFICE_PATH, ['--headless', '--convert-to', 'pdf', '--outdir', outDir, file]);
    pdf = join(outDir, `${basename(file, extname(file))}.pdf`);
  }
  await tool(config.PDFTOPPM_PATH, ['-png', '-scale-to-x', '1920', '-scale-to-y', '-1', pdf, join(outDir, 'slide')]);
  return (await readdir(outDir)).filter((f) => /^slide-\d+\.png$/.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
