'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/circuits.js');
const D = require('../src/drawing.js');
test('every part is editable once and each unknown has a visible marker', () => {
  for (const spec of C.library) {
    for (const value of [0.1,999.9]) {
      const c = C.build(spec,Object.fromEntries(Object.keys(spec.defaults).map(id => [id,value])));
      const svg = D.render(c);
      const names = [...svg.matchAll(/data-part="([A-Z0-9]+)"/g)].map(m => m[1]).sort();
      assert.deepEqual(names,Object.keys(spec.defaults).sort());
      assert.equal((svg.match(/class="point point-/g) || []).length,c.count);
      assert.equal((svg.match(/class="current-arrow"/g) || []).length,c.branches.filter(b=>!b.source).length);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
      assert.doesNotMatch(D.render(c,true),/tabindex|data-part/);
    }
  }
});
test('each link and branch agrees with the schematic topology', () => {
  const ids = new Set();
  for (const spec of C.library) {
    assert.ok(!ids.has(spec.id));
    ids.add(spec.id);
    const c = C.build(spec);
    spec.columns.forEach(([,node,leg,link],i) => {
      if (leg.startsWith('VS')) assert.equal(leg,node);
      if (i+1 < spec.columns.length && !link) assert.equal(node,spec.columns[i+1][1]);
    });
    for (const b of c.branches) {
      const terms = c.terms.flat().filter(t=>t.id===b.id);
      const shared = Number.isInteger(b.a) && b.a > 0 && Number.isInteger(b.b) && b.b > 0;
      assert.equal(terms.length, shared ? 2 : 1);
      if (shared) terms[0].row.forEach((x,i) => assert.ok(x.n * terms[1].row[i].d === -terms[1].row[i].n * x.d));
    }
  }
});
