import { readFile } from 'node:fs/promises';
import path from 'node:path';

const templates = new Map<string, string>();

/**
 * Load and cache the index.html template.
 * In dev, the template is re-read each time to allow HMR edits.
 * In prod, it's read once and cached.
 */
export async function loadTemplate(templatePath: string, cache: boolean): Promise<string> {
  if (cache && templates.has(templatePath)) {
    return templates.get(templatePath)!;
  }
  const html = await readFile(path.resolve(templatePath), 'utf-8');
  if (cache) templates.set(templatePath, html);
  return html;
}

/**
 * Split the template at the SSR mount point so we can stream the app
 * between the head and the closing body tag.
 */
export function splitTemplate(html: string): { head: string; tail: string } {
  const marker = '<!--ssr-outlet-->';
  const idx = html.indexOf(marker);
  if (idx === -1) {
    throw new Error(`SSR template is missing the ${marker} marker`);
  }
  return {
    head: html.slice(0, idx),
    tail: html.slice(idx + marker.length),
  };
}
