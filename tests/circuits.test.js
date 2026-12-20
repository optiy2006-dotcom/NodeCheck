'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/linear.js');
const C = require('../src/circuits.js');
const base = C.build(C.library[0]);
// Hand-derived integer equations and exact node voltages, independent of the model generator.
const fixtures = [
  [['7V1 - 2V2 = 48', '3V2 - V1 = 4'], ['8','4']],
  [['3V1 = 24'], ['8']],
  [['V1/2 = 3'], ['6']],
  [['6V1 - 2V2 = 45', '2V2 = V1'], ['9','9/2']],
  [['5V1 - 2V2 = 36','5V2 - 2V1 = -18'], ['48/7','-6/7']],
  [['2V1 - V2 = 16', '4V2 = 2V1 + V3', '3V3 - 2V2 = 8'], ['12','8','8']]
];
C.library.forEach((spec,k) => {
  test(spec.id + ' agrees with hand-derived equations and voltages', () => {
    const c = C.build(spec);
    assert.deepEqual(c.solution.values.map(L.str),fixtures[k][1]);
    fixtures[k][0].forEach((text,i) => assert.equal(C.check(c,i,text).ok,true));
    c.rows.forEach((r,i) => assert.equal(C.check(c,i,C.intEquation(r)).ok,true));
  });
  test(spec.id + ' balances KCL exactly over 30 value sets', () => {
    for (let seed = 0; seed < 30; seed++) {
      const parts = Object.fromEntries(Object.keys(spec.defaults).map((key,i) => [key, (1 + ((seed + 7) * (i + 11) * 37) % 250) / 10]));
      const c = C.build(spec,parts);
      c.rows.forEach((r,i) => {
        assert.deepEqual(C.evaluate(r,c.solution.values),L.zero);
        assert.ok(C.check(c,i,c.equations[i]).ok);
        assert.ok(!C.check(c,i,c.equations[i].replace('= 0','= 1')).ok);
      });
    }
  });
});
test('a common reference convention can be reversed, rearranged or rescaled', () => {
  for (const s of ['(12-V1)/2=V1/8+(V1-V2)/4','v1/8 + (v1-v2)/4 + (v1-12)/2',
    '2(7V1-2V2)=96','−7V₁ + 2V₂ = -48','0.875V_1 - .25V_2=6',
    '(V1−VS1)÷R1 + V1/R2 + (V1−V2)/R3 = 0','48=7*V1-2×V2']) {
    assert.ok(C.check(base,0,s).ok,s);
  }
  assert.ok(C.check(base,1,'I1 = V2/R4 + (V2 - V1)/R3').ok);
});
test('diagnoses a missing term, a sign flip and a false ground', () => {
  for (const [i,s,kind,branch] of [[0,'(V1-12)/2+(V1-V2)/4=0','missing','R2'],
    [1,'(V2-V1)/4+V2/2+1=0','sign','I1'],
    [0,'(V1-12)/2 + V1/8 + V1/4 = 0','ground','R3'],
    [0,'(V1-12)/2+V1/8+2*(V1-V2)/4=0','double','R3']]) {
    const result = C.check(base,i,s);
    assert.equal(result.kind,kind,s);
    assert.equal(result.branch,branch,s);
  }
});
test('a swapped row and a lucky numeric solution are not the requested KCL equation', () => {
  assert.equal(C.check(base,0,'3V2 - V1 = 4').kind,'swapped');
  for (const s of ['V1=8','V2=4','V2=V1/2','0=0','2=3','V1-V1=0','7.00000000001V1-2V2=48']) {
    assert.equal(C.check(base,0,s).ok,false,s);
  }
});
test('malformed, oversized and nonlinear expressions are rejected safely', () => {
  for (const s of ['', '1/0','V1/(2-2)','V1*V2','2/V1', 'V1=V2=1','V9', 'x', '7..1', '2 3', 'V1=',
    'V1^2', 'V1/(1+V2)', '((V1)',')','3/V1','constructor','1'.repeat(241),'alert(1)','<svg>']) {
    assert.equal(C.check(base,0,s).kind,'syntax',s);
  }
});
test('component inputs are bounded and resistance cannot be zero', () => {
  for (const R1 of [0,-1,NaN,Infinity,1000,0.01,'',false,'1e2']) {
    assert.throws(() => C.build(base.spec,{R1}));
  }
  assert.equal(C.build(base.spec,{R1:0.1}).parts.R1,0.1);
  assert.equal(C.build(base.spec,{R1:999.9}).parts.R1,999.9);
});
test('elimination handles a row swap and reports a singular matrix', () => {
  assert.deepEqual(L.solve([[0,2,-4],[2,1,-6]].map(r => r.map(L.number))).values.map(L.str),['2','2']);
  assert.throws(() => L.solve([[1,1,0],[2,2,0]].map(r => r.map(L.number))),/unique/);
});
