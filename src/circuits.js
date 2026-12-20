// Each column describes [x, top node, vertical branch to ground, link to next column].
// A missing horizontal resistor means a wire. Numbered nodes are unknown voltages.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./linear.js'));
  else root.Circuits = factory(root.Linear);
})(globalThis, L => {
  'use strict';
  const library = [
    {
      id:'two-node', name:'Two-node circuit', level:'Intermediate',
      focus:'Balance a voltage supply and a current source.',
      columns:[[84,'VS1','VS1','R1'],[268,1,'R2','R3'],[448,2,'R4'],[616,2,'I1']],
      defaults:{VS1:12, R1:2, R2:8, R3:4, R4:2, I1:1}
    },
    {
      id:'divider', name:'Voltage divider', level:'Beginner',
      focus:'Find the voltage at a single junction.',
      columns:[[182,'VS1','VS1','R1'],[518,1,'R2']],
      defaults:{VS1:12, R1:2, R2:4}
    },
    {
      id:'parallel', name:'Parallel branches', level:'Beginner',
      focus:'Split an incoming current between two paths.',
      columns:[[120,1,'I1'],[350,1,'R1'],[580,1,'R2']],
      defaults:{I1:3, R1:6, R2:3}
    },
    {
      id:'ladder', name:'Resistor ladder', level:'Intermediate',
      focus:'Account for the load on a voltage divider.',
      columns:[[114,'VS1','VS1','R1'],[350,1,'R2','R3'],[586,2,'R4']],
      defaults:{VS1:15, R1:2, R2:6, R3:3, R4:3}
    },
    {
      id:'dual', name:'Dual supply', level:'Intermediate',
      focus:'Follow the polarity of two opposing supplies.',
      columns:[[84,'VS1','VS1','R1'],[266,1,'R2','R3'],[434,2,'R4','R5'],[616,'VS2','VS2']],
      defaults:{VS1:18, R1:3, R2:6, R3:3, R4:6, R5:3, VS2:9},
      reversed:['VS2']
    },
    {
      id:'three-node', name:'Three-node network', level:'Advanced',
      focus:'Set up and eliminate three coupled unknowns.',
      columns:[[74,'VS1','VS1','R1'],[214,1,'R2','R3'],[350,2,'R4','R5'],[486,3,'R6'],[626,3,'I1']],
      defaults:{VS1:24, R1:3, R2:6, R3:2, R4:4, R5:4, R6:8, I1:1}
    }
  ];
  const subscript = name => String(name).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  const label = n => n === 0 ? 'ground' : (typeof n === 'number' ? subscript('V' + n) : subscript(n));
  const unit = name => ({R:'Ω', I:'A', V:'V'})[name[0]];
  const direction = (spec, id) => spec.reversed?.includes(id) ? -1 : 1;
  function build(spec, overrides = {}) {
    const parts = {};
    for (const [key, initial] of Object.entries(spec.defaults)) {
      const v = Object.hasOwn(overrides, key) ? overrides[key] : initial;
      if (!/^\d{1,3}(?:\.\d)?$/.test(String(v)) || v < 0.1 || v > 999.9) {
        throw new Error('Use values from 0.1 to 999.9 with at most one decimal place.');
      }
      parts[key] = Number(v);
    }
    const count = Math.max(...spec.columns.map(c => typeof c[1] === 'number' ? c[1] : 0));
    const nodes = Array.from({length:count}, (_, i) => i + 1);
    const branches = [];
    for (const [i, [,a,leg,link]] of spec.columns.entries()) {
      if (leg.startsWith('R')) branches.push({id:leg, a, b:0});
      if (leg.startsWith('I')) branches.push({id:leg, a:0, b:a, source:true});
      if (link) branches.push({id:link, a, b:spec.columns[i + 1][1]});
    }
    const voltage = n => typeof n === 'string' ? L.constant(count, parts[n] * direction(spec,n))
      : n ? L.variable(count, n) : L.blank(count);
    const terms = nodes.map(n => branches.filter(b => b.a === n || b.b === n).map(b => {
      const id = b.id;
      const other = b.a === n ? b.b : b.a;
      const value = parts[id];
      const V = 'V' + n;
      if (b.source) {
        const leaving = -value * direction(spec, id);
        return {id, other, source:true, text:String(leaving), row:L.constant(count, leaving)};
      }
      const gain = L.div(L.one, L.number(value));
      const row = L.scale(L.diff(voltage(n), voltage(other)), gain);
      const across = !other ? V : typeof other === 'string'
        ? '(' + V + (direction(spec,other) < 0 ? '+' : '-') + parts[other] + ')'
        : '(' + V + '-V' + other + ')';
      return {id, other, row, text:across + '/' + value,
        grounded:L.scale(voltage(n), gain), farOnly:L.scale(voltage(other), L.neg(gain))};
    }).sort((a,b) => Number(!!a.source) - Number(!!b.source) || a.id.localeCompare(b.id)));
    const rows = terms.map(list => list.reduce((r,t) => L.sum(r,t.row), L.blank(count)));
    const solution = L.solve(rows);
    const equations = terms.map(ts => ts.map(t => t.text).join(' + ').replace(/\+ -/g,'- ') + ' = 0');
    return {spec, parts, count, nodes, branches, terms, rows, solution, equations};
  }

  function intEquation(row) {
    let text = '';
    L.integers(row).slice(0, -1).forEach((x,i) => {
      if (!x.n) return;
      const abs = x.n < 0n ? -x.n : x.n;
      text += x.n < 0n ? (text ? ' − ' : '−') : (text ? ' + ' : '');
      text += (abs === 1n ? '' : abs) + label(i + 1);
    });
    return (text || '0') + ' = ' + L.str(L.neg(L.integers(row).at(-1))).replace('-', '−');
  }
  function evaluate(row, values) {
    return values.reduce((total,x,i) => L.add(total, L.mul(row[i], x)), row.at(-1));
  }

  // Match a single structural change, up to scaling. Error matches are hypotheses:
  // algebraically identical mistakes cannot always be disambiguated from the input.
  function check(c, i, input) {
    let answer;
    const fail = (kind, message, branch = '') => ({ok:false, kind, message, branch});
    try { answer = L.parse(input,c.count,c.parts); }
    catch (e) { return fail('syntax', e.message); }
    if (L.scalar(answer)) return fail('constant', 'Include a node voltage. A constant alone cannot describe this node’s current balance.');
    const expected = c.rows[i];
    if (L.equivalent(answer,expected)) return {ok:true, kind:'correct', message:'Correct. All branch currents balance.'};
    const other = c.rows.findIndex(r => L.equivalent(answer,r));
    if (other !== -1) return fail('swapped','This matches the equation for ' + label(other+1) + '. Check the node labels.');
    const node = label(i+1);
    for (const t of c.terms[i]) {
      const rest = L.diff(expected,t.row);
      const id = subscript(t.id);
      if (L.equivalent(answer,rest)) return fail('missing','Check ' + id + '. Your equation matches the balance with that branch left out.', t.id);
      if (L.equivalent(answer,L.diff(rest,t.row))) return fail('sign','Check the sign of ' + id + '. ' +
        (t.source ? 'The arrow points into ' + node + ', so subtract this current when summing outgoing currents.'
          : 'Use the same current convention for this branch as for the others.'), t.id);
      if (L.equivalent(answer,L.sum(expected,t.row))) return fail('double','Check ' + id + '. Its current may have been counted twice.', t.id);
      if (!t.source && t.other) {
        if (L.equivalent(answer,L.sum(rest,t.grounded))) return fail('ground','Check ' + id + '. Its far end is ' +
          (typeof t.other === 'number' ? label(t.other) : c.parts[t.other] * direction(c.spec,t.other) + ' V') +
          ', not ground. Use the voltage difference across it.',t.id);
        if (L.equivalent(answer,L.sum(rest,t.farOnly))) return fail('near','Check ' + id + '. Include ' + node + ' in the voltage difference across it.',t.id);
      }
    }
    if (!answer[i].n) return fail('node','Include ' + node + ' in the voltage drop for each resistor connected to it.');
    const norm = L.scale(answer,L.div(expected[i],answer[i]));
    const errors = expected.map((v,j) => !L.eq(v,norm[j]));
    if (errors.filter(Boolean).length === 1 && errors[c.count]) return fail('source','Your voltage coefficients agree. Check source values, polarity and the sign of each constant.');
    for (const t of c.terms[i]) {
      if (typeof t.other === 'number' && t.other && errors[t.other-1]) {
        return fail('coupling','Check the coefficient of ' + label(t.other) + '. The shared branch ' + subscript(t.id) +
          ' uses the difference between both node voltages divided by ' + c.parts[t.id] + ' Ω.',t.id);
      }
    }
    return fail('generic','Check each term at ' + node + '. Use one current for each connection and keep fractions exact.');
  }
  return {library, build, check, label, subscript, unit, direction, intEquation, evaluate};
});
