import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
test('car artwork has no known failing third-party image hosts',()=>{
  const css=readFileSync(path.join(root,'style.css'),'utf8');
  assert(!/likeapic\.com|xtrafondos\.com|kaixinlighting\.com\.cn/.test(css));
  for (const name of ['vortex','pulse','venom','phantom']) {
    const relative=`assets/cars/${name}.jpg`;
    assert(css.includes(relative), relative);
    assert(existsSync(path.join(root,relative)), relative);
    const jpg=readFileSync(path.join(root,relative));
    assert(jpg[0]===0xff&&jpg[1]===0xd8,`Invalid JPEG: ${relative}`);
  }
});
