#!/usr/bin/env node
// Makes the stylesheets honour data-h, so a heading can change level without
// changing how it looks.
//
// The Nicepage export gave most pages several h1s. src/html/ now has one per
// page; the others are h2s that keep their old level in data-h="1" (and the
// About page's h1 was an h3, data-h="3"). This rewrites every h1..h6 selector
// in the built CSS to follow the original level. :where() keeps specificity
// exactly as it was, so no other rule wins or loses because of it.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function headingCss(css) {
  return css.replace(/([^{}]+)\{/g, (all, selector) =>
    selector.trimStart().startsWith('@') ? all :
    `${selector.replace(/(^|[\s,>+~(])h([1-6])(?![\w-])/g, (_m, before, n) =>
      `${before}:is(h${n}:where(:not([data-h])),${n === '1' ? 'h2' : 'h1'}:where([data-h="${n}"]))`)}{`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
  const root = existsSync(join(dist, 'client')) ? join(dist, 'client') : dist;
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  let changed = 0;
  let extra = 0;
  for (const file of walk(root)) {
    const before = readFileSync(file, 'utf8');
    if (file.endsWith('.css')) {
      const after = headingCss(before);
      if (after !== before) { writeFileSync(file, after); changed++; }
    } else if (file.endsWith('.html')) {
      const after = before.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_m, a, css, b) => a + headingCss(css) + b);
      if (after !== before) writeFileSync(file, after);
      const h1 = (before.match(/<h1[\s>]/gi) ?? []).length;
      if (h1 !== 1) { console.error(`heading-levels: ${file} has ${h1} h1 elements, expected 1`); extra++; }
    }
  }
  console.log(`heading-levels: ${changed} stylesheet(s) updated`);
  if (extra) process.exit(1);
}
