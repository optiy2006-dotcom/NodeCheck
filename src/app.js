/* The user interface only renders trusted circuit data. Student text stays in
   input values, and feedback containing snippets is displayed as textContent. */
(() => {
  'use strict';
  const C = window.Circuits, L = window.Linear, D = window.Drawing;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const icons = {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    layers:'<path d="m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5"/>',
    book:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>',
    moon:'<path d="M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    shuffle:'<path d="M3 6h2.5c5.5 0 7.5 12 13 12H21m-3-3 3 3-3 3M3 18h2.5c2 0 3.5-1.5 5-3.5m3-5C15 7.5 16.5 6 18.5 6H21m-3-3 3 3-3 3"/>',
    sliders:'<path d="M3 7h3m5 0h10M3 17h11m5 0h2"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/>',
    circuit:'<path d="M1 12h4l2-6 3 12 4-12 3 12 2-6h4"/>',
    expand:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
    shrink:'<path d="M9 4v5H4m11-5v5h5M4 15h5v5m6 0v-5h5"/>',
    reset:'<path d="M3.5 11a8.5 8.5 0 1 1 2.4 7M3.5 5v6h6"/>',
    checkcircle:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16 9.5"/>',
    bulb:'<path d="M9 18c0-4-4-4.5-4-9a7 7 0 1 1 14 0c0 4.5-4 5-4 9H9zm1 3h4"/>',
    steps:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zm0 0v6h6M8 13h8m-8 4h6"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
    close:'<path d="M6 6l12 12M6 18 18 6"/>',
    previous:'<path d="m16 5-7 7 7 7"/>',next:'<path d="m8 5 7 7-7 7"/>'
  };
  const icon = key => `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
  all('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
  function level(spec) {
    const n = ['Beginner','Intermediate','Advanced'].indexOf(spec.level) + 1;
    return `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${[1,2,3].map(i =>
      `<rect x="${5*i-4}" y="${14-i*4}" width="3.2" height="${i*4}" rx="1" opacity="${i > n ? .25 : 1}"/>`).join('')}</svg>${spec.level}`;
  }
  const read = key => {try { return localStorage.getItem('nodecheck.' + key); } catch {return null;}};
  function write(key,val) {try { localStorage.setItem('nodecheck.'+key,val); } catch { /* Offline storage may be disabled. */ }}
  const solved = new Set((read('solved') || '').split(',').filter(id => C.library.some(x => x.id === id)));
  const drafts = new Map();
  let active = 0, circuit, field = 0, hintStep = 0, timeout, zoom = 100, dx = 0, dy = 0;
  function toast(message) {
    clearTimeout(timeout);
    $('#toast').textContent = message;
    $('#toast').hidden = false;
    timeout = setTimeout(() => $('#toast').hidden = true,2400);
  }
  function theme(value) {
    document.documentElement.dataset.theme = value;
    $('#theme').innerHTML = icon(value === 'dark' ? 'sun' : 'moon');
    $('#theme').setAttribute('aria-label', 'Switch to ' + (value === 'dark' ? 'light' : 'dark') + ' mode');
  }
  theme(read('theme') === 'dark' ? 'dark' : 'light');
  $('#theme').onclick = () => {
    const value = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    theme(value);
    write('theme',value);
  };
  function progress() {
    const count = solved.size + ' of ' + C.library.length + ' solved';
    $('#done').textContent = $('.library-count').textContent = count;
    $('#progress-bars').innerHTML = C.library.map((_,i) => `<span class="${i < solved.size ? 'complete' : ''}"></span>`).join('');
  }
  function navigate() {
    const library = location.hash === '#circuits';
    $('#workspace').hidden = library;
    $('#library').hidden = !library;
    $('nav [aria-current]')?.removeAttribute('aria-current');
    $(library ? '#library-tab' : '#work-tab').setAttribute('aria-current','page');
    if (library) {
      $('.catalog').innerHTML = C.library.map((spec,i) => `<button class="card preview" data-index="${i}">
        <div class="thumbnail">${D.render(C.build(spec),true)}</div>
        <div class="details">${solved.has(spec.id) ? '<span class="completed">Solved</span>' : ''}<span class="level">${level(spec)}</span>
        <h2>${spec.name}</h2><p>${spec.focus}</p></div></button>`).join('');
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',navigate);
  $('.catalog').onclick = e => {
    const button = e.target.closest('[data-index]');
    if (!button) return;
    select(+button.dataset.index);
    location.hash = 'practice';
  };
  function select(index) {
    if (circuit) drafts.set(active,{parts:circuit.parts, texts:all('.row input').map(x => x.value)});
    active = (index + C.library.length) % C.library.length;
    const draft = drafts.get(active);
    load(C.build(C.library[active],draft?.parts),draft?.texts);
    window.scrollTo(0,0);
  }
  $('#next').onclick = () => select(active+1);
  $('#previous').onclick = () => select(active-1);

  function load(next, texts = []) {
    circuit = next;
    field = hintStep = 0;
    $('#outcome').hidden = true;
    $('#title').textContent = next.spec.name;
    $('#level').innerHTML = level(next.spec);
    $('#brief').textContent = next.count === 1 ? 'Write a KCL equation for the unknown node.' : 'Write a KCL equation for each unknown node.';
    $('#check').innerHTML = icon('checkcircle') + (next.count === 1 ? 'Check equation' : 'Check equations');
    $('#diagram').innerHTML = D.render(next);
    setZoom(100);
    $('#rows').innerHTML = next.nodes.map(n => `<div class="row">
      <label for="eq${n}"><span class="node-dot node-${n}"></span>Node ${C.label(n)}</label>
      <input id="eq${n}" type="text" maxlength="240" placeholder="Enter equation for V${n}" aria-describedby="result${n}" autocapitalize="characters" spellcheck="false" autocorrect="off">
      <p class="result" role="status" id="result${n}"></p></div>`).join('');
    const inputs = all('.row input');
    inputs.forEach((input,i) => {
      input.value = texts[i] || '';
      input.onfocus = () => {
        if (field !== i) {
          hintStep = 0;
          if ($('#outcome').classList.contains('tip')) $('#outcome').hidden = true;
        }
        field = i;
        $('.point-' + (i+1)).classList.add('lit');
      };
      input.onblur = () => $('.point-' + (i+1))?.classList.remove('lit');
      input.oninput = () => {
        input.removeAttribute('aria-invalid');
        input.nextElementSibling.textContent = '';
        delete input.dataset.errorPart;
        if (!$('#outcome').classList.contains('tip')) $('#outcome').hidden = true;
        highlight();
      };
      input.onkeydown = e => {
        if (e.key === 'Enter' && inputs[i+1] && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          inputs[i+1].focus();
        }
      };
    });
    const keys = [...next.nodes.map(n => [C.label(n),'V'+n]),['+','+'],['−','-'],['×','*'],['÷','/'],['(','('],[')',')'],['=','=']];
    $('#keys').innerHTML = keys.map(([label,op]) => `<button type="button" class="key ${op.startsWith('V') ? 'var' : ''}" data-op="${op}">${label}</button>`).join('');
    progress();
  }
  $('#keys').onmousedown = e => {if (e.target.closest('button')) e.preventDefault();};
  $('#keys').onclick = e => {
    const key = e.target.closest('[data-op]');
    if (!key) return;
    const input = all('.row input')[field];
    const {selectionStart:a, selectionEnd:b} = input;
    input.focus({preventScroll:true});
    if (input.value.length - (b-a) + key.dataset.op.length > 240) return;
    input.setRangeText(key.dataset.op,a,b,'end');
    input.dispatchEvent(new Event('input'));
  };
  function highlight() {
    all('.component').forEach(el => el.classList.remove('flagged'));
    for (const x of all('[data-error-part]')) {
      if (x.dataset.errorPart) $('[data-part="' + x.dataset.errorPart + '"]')?.classList.add('flagged');
    }
  }
  $('#clear').onclick = () => {
    all('.row input').forEach(el => {
      el.value='';
      el.dispatchEvent(new Event('input'));
    });
    $('#outcome').hidden = true;
    hintStep = 0;
    $('#eq1').focus();
  };
  $('#equations').onsubmit = e => {
    e.preventDefault();
    const results = all('.row input').map((input,i) => {
      const result = C.check(circuit,i,input.value);
      input.setAttribute('aria-invalid',String(!result.ok));
      input.nextElementSibling.textContent = result.message;
      input.dataset.errorPart = result.branch || '';
      return result.ok;
    });
    highlight();
    hintStep = 0;
    const outcome = $('#outcome');
    outcome.hidden = true;
    outcome.className = 'feedback';
    if (results.every(Boolean)) {
      solved.add(circuit.spec.id);
      write('solved', [...solved].join(','));
      progress();
      outcome.innerHTML = `<strong>Balanced. ${voltages()}</strong><p>Open the solution to see the working.</p>`;
      outcome.hidden = false;
    } else {
      field = results.indexOf(false);
    }
  };
  function hint() {
    const node = C.label(field+1);
    const items = circuit.terms[field];
    const names = items.map(t => C.subscript(t.id)).join(', ');
    const shared = items.find(t => t.other && !t.source);
    const term = shared || items[0];
    const tips = [
      `Trace the ${items.length} branches connected to ${node} (${names}). Take all currents leaving the node as positive.`,
      `For ${C.subscript(term.id)}, subtract the voltage at the far end from ${node}, then divide by ${circuit.parts[term.id]} Ω. ${items.some(t=>t.source) ? 'The source arrow points into the node, so its current is negative in this sum.' : 'Ground is 0 V.'}`,
      `Start with ${pretty(term.text)} for ${C.subscript(term.id)}. Add the signed current from each remaining branch and set the sum to zero.`
    ];
    const stage = hintStep++ % tips.length;
    const box = $('#outcome');
    box.className = 'feedback tip';
    box.innerHTML = `<strong>${node} · Hint ${stage + 1} of 3</strong><p>${tips[stage]}</p><button type="button" id="more">${stage === 2 ? 'Close hint' : 'Next hint'}</button>`;
    box.hidden = false;
    $('#more').onclick = stage === 2 ? () => {box.hidden=true;hintStep=0;} : hint;
    if (box.getBoundingClientRect().bottom > innerHeight) box.scrollIntoView({block:'nearest'});
  }
  $('#hint').onclick = hint;
  function openModal(title,html) {
    $('#dialog-title').textContent = title;
    $('#content').innerHTML = html;
    $('#modal').showModal();
    $('#modal').scrollTop = 0;
  }
  const close = () => $('#modal').close();
  $('#close').onclick = close;
  $('#modal').onclick = e => {
    if (e.target !== $('#modal')) return;
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  };
  $('#guide').onclick = () => {
    openModal('Quick guide', `<h3>Start at one node</h3>
      <p>Kirchhoff’s current law (KCL) says that the total current entering a node equals the total leaving it. Choose one direction as positive and use it consistently.</p>
      <h3>Write the current through each resistor</h3>
      <p>For a 5 Ω resistor between V₁ and V₂, the current leaving V₁ is <strong>(V1−V2)/5</strong>. For a resistor to ground, use 0 V at the far end.</p>
      <div class="formula"><strong>Example with 2 A entering a node</strong>(V1−V2)/5 + V1/10 = 2</div>
      <p>Type V1, V2 or V3 as shown. Names such as R1, VS1 and I1 use the component magnitudes in the diagram. Apply the source polarity yourself. Omit unit symbols.</p>
      <h3>What the checker accepts</h3>
      <p>Use +, −, *, / and parentheses. Use exact fractions for repeating decimals. You can rearrange terms, reverse every current or multiply the whole equation by a nonzero number. If you omit the equals sign, the sum is assumed to equal zero.</p>
      <p>Give one equation per labelled node. A solved voltage alone usually does not show a multi-node current balance. Orange components indicate a branch worth checking.</p>
      <h3>Using the diagram</h3>
      <p>Select a component to edit it. The optional gold arrows show reference directions. A negative current flows the other way. Zoom in and drag to pan.</p>
      <p>Press Enter to move to the next node. Press Ctrl + Enter to check all nodes. Solved circuits and your theme are saved in this browser when storage is available.</p>
      <button class="btn primary" id="understood">Got it</button>`);
    $('#understood').onclick = close;
  };
  function edit(id) {
    const parts = Object.entries(circuit.parts);
    openModal('Edit component values', `<p>Use 0.1 to 999.9 with up to one decimal place. Applying new values clears the current equations.</p>
      <form id="editor"><div class="edit-grid">${parts.map(([k,v]) =>
        `<label>${C.subscript(k)} · ${C.unit(k)}<input type="number" name="${k}" min="0.1" max="999.9" step="0.1" required value="${v}"></label>`).join('')}</div>
      <div class="result" id="edit-error" role="alert"></div>
      <button type="button" class="text-btn" id="restore">Restore original values</button>
      <button class="btn primary" type="submit">Apply values</button></form>`);
    if (id) $('#editor').elements[id].select();
    $('#restore').onclick = () => {
      for (const [k,v] of Object.entries(circuit.spec.defaults)) $('#editor').elements[k].value = v;
    };
    $('#editor').onsubmit = e => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.target));
      try {
        const newCircuit = C.build(circuit.spec,values);
        close();
        if (parts.some(([k,v]) => v !== newCircuit.parts[k])) {
          load(newCircuit);
          toast('Component values updated');
        }
      } catch (error) {$('#edit-error').textContent = error.message;}
    };
  }
  $('#edit').onclick = () => edit();
  $('#shuffle').onclick = () => {
    const old = circuit, texts = all('.row input').map(x => x.value);
    const values = {};
    for (const [k,v] of Object.entries(circuit.parts)) {
      const choices = (k[0] === 'I' ? [1,2,3,4,5] : k[0] === 'V' ? [5,6,9,10,12,15,18,20,24] : [1,2,3,4,5,6,8,10,12]).filter(x=>x!==v);
      values[k] = choices[Math.floor(Math.random()*choices.length)];
    }
    function change() {
      load(C.build(old.spec,values));
      toast('New component values ready');
    }
    if (texts.some(t => t.trim())) {
      openModal('Randomize values?', '<p>Replacing the component values will clear your equations for this circuit.</p><button class="btn primary" id="confirm">Randomize and clear</button>');
      $('#confirm').onclick = () => {close();change();};
    } else change();
  };
function pretty(text) {
    return text.replace(/V([1-3])/g,(_,n) => C.label(+n)).replaceAll('-','−');
  }
  function numeric(x) {
    const exact = L.str(x).replace('-','−');
    if (x.d === 1n) return exact;
    const val = L.decimal(x);
    const approx = (Math.abs(val) < .001 ? val.toPrecision(4) : String(+val.toFixed(4))).replace('-','−');
    return exact + (Number(approx.replace('−','-')) === val ? ' = ' : ' ≈ ') + approx;
  }
  function voltages() {
    return circuit.solution.values.map((x,i) => C.label(i+1) + ' = ' + numeric(x) + ' V').join(' · ');
  }
  function explain() {
    const c = circuit, {operations,substitutions,values} = c.solution;
    const equations = c.equations.map((text,i) => `<div class="formula"><strong>${C.label(i+1)} · ${c.terms[i].map(t=>C.subscript(t.id)).join(', ')}</strong>${pretty(text)}</div>`).join('');
    const simplify = c.rows.map((row,i) => `(${i+1}) &nbsp; ${C.intEquation(row)}`).join('<br>');
    const eliminated = operations.map(op => {
      if (op.swap) return `Swap rows ${op.swap[0]+1} and ${op.swap[1]+1}.`;
      const a = op.factor.n < 0n ? L.neg(op.factor) : op.factor;
      const rule = `Row ${op.i+1} ${op.factor.n < 0n ? '+' : '−'} ${L.eq(a,L.one) ? '' : L.str(a) + ' × '}row ${op.k+1}`;
      return `<div class="formula"><strong>${rule}, simplified</strong>(${op.i+1}) &nbsp; ${C.intEquation(op.row)}</div>`;
    }).join('');
    const back = substitutions.map(({i,row,rhs,value}) => {
      let arithmetic = L.str(L.neg(row.at(-1)));
      for (let j=i+1;j<c.count;j++) {
        if (!row[j].n) continue;
        const abs = row[j].n < 0n ? L.neg(row[j]) : row[j];
        arithmetic += (row[j].n < 0n ? ' + ' : ' − ') + (L.eq(abs,L.one) ? '' : L.str(abs) + ' × ') + '(' + L.str(values[j]) + ')';
      }
      const reduced = L.str(rhs);
      const extra = arithmetic === reduced ? '' : `(${arithmetic}) / ${L.str(row[i])} = `;
      const division = L.eq(row[i],L.one) ? '' : `(${reduced}) / ${L.str(row[i])} = `;
      return `<div class="formula"><strong>From row ${i+1}</strong>${C.label(i+1)} = ${extra}${division}${numeric(value)} V</div>`;
    }).join('');
    const proof = c.terms.map((ts,i) => {
      const currents = ts.map(t => C.subscript(t.id) + ' = ' + L.str(C.evaluate(t.row,values)) + ' A').join('<br>');
      return `<div class="formula"><strong>${C.label(i+1)}</strong>${currents}<br>Sum = ${L.str(C.evaluate(c.rows[i],values))} A</div>`;
    }).join('');
    openModal('Worked solution', `<h3>1. Sum the outgoing currents</h3>
      <p>Use (near voltage − far voltage) / resistance. An incoming current source contributes a negative term. Ground is 0 V.${c.spec.reversed?.length ? ' The positive terminal of VS₂ is grounded, so its top terminal is −' + c.parts.VS2 + ' V.' : ''}</p>${equations}
      <h3>2. Simplify each equation</h3><p>Clear the denominators, collect like terms and move constants to the right.</p>
      <div class="formula">${simplify}</div>
      ${eliminated ? '<h3>3. Eliminate variables</h3><p>Combine the rows to cancel one unknown at a time.</p>' + eliminated : ''}
      <h3>${eliminated ? '4. Substitute back' : '3. Solve for the voltage'}</h3>${back}
      <div class="answer">${voltages()}</div>
      <details><summary>Verify the branch currents</summary><p>Negative values enter the labelled node. Each sum must be zero.</p>${proof}</details>
      <button class="btn primary" id="return">Back to practice</button>`);
    $('#return').onclick = close;
  }
  $('#solution').onclick = explain;

  // Zoom and pan only affect the SVG. Reuse the same board in the larger dialog.
  function transform() {
    const view = $('#viewport');
    const mx = Math.max(0, view.clientWidth * (zoom/100-1)/2);
    const my = Math.max(0, view.clientHeight * (zoom/100-1)/2);
    dx = Math.max(-mx,Math.min(mx,dx));
    dy = Math.max(-my,Math.min(my,dy));
    $('#diagram').style.transform = `translate(${dx}px, ${dy}px) scale(${zoom/100})`;
  }
  function setZoom(z) {
    zoom = Math.min(200,Math.max(75,z));
    $('#scale').textContent = zoom + '%';
    $('#minus').disabled = zoom <= 75;
    $('#plus').disabled = zoom >= 200;
    $('#viewport').classList.toggle('zoomed',zoom > 100);
    transform();
  }
  $('#minus').onclick = () => setZoom(zoom-25);
  $('#plus').onclick = () => setZoom(zoom+25);
  $('#scale').onclick = () => setZoom(100);
  $('#arrows').onchange = e => $('#board').classList.toggle('with-arrows',e.target.checked);
  window.addEventListener('resize',transform);
  let drag, dragged = false;
  $('#viewport').onpointerdown = e => {
    dragged = false;
    if (zoom <= 100) return;
    drag = {x:e.clientX,y:e.clientY,dx,dy};
  };
  $('#viewport').onpointermove = e => {
    if (!drag) return;
    if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 4) return;
    dragged = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    dx = drag.dx + e.clientX - drag.x;
    dy = drag.dy + e.clientY - drag.y;
    transform();
  };
  $('#viewport').onpointerup = $('#viewport').onpointercancel = () => drag = null;
  $('#diagram').onclick = e => {
    const part = e.target.closest('[data-part]');
    if (part && !dragged) edit(part.dataset.part);
  };
  $('#diagram').onkeydown = e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.part) {
      e.preventDefault(); edit(e.target.dataset.part);
    }
  };
  function sizeLabel(big) {
    const button = $('#expand');
    button.innerHTML = icon(big ? 'shrink' : 'expand');
    button.title = (big ? 'Collapse' : 'Expand') + ' diagram';
    button.setAttribute('aria-label',button.title);
  }
  $('#expand').onclick = () => {
    if ($('#large').open) return $('#large').close();
    $('#large').append($('#board'));
    sizeLabel(true);
    $('#large').showModal();
    setZoom(100);
  };
  $('#large').onclose = () => {
    $('#board-space').append($('#board'));
    sizeLabel(false);
    setZoom(100);
    $('#expand').focus({preventScroll:true});
  };
  select(0);
  navigate();
})();
