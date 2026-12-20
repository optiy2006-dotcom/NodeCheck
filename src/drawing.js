// SVG circuit layout, shared by the workspace, previews and the expanded view.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./circuits.js'));
  else root.Drawing = factory(root.Circuits);
})(globalThis, C => {
  'use strict';
  const colors = ['#bca4ff','#53e4cd','#ffbf79'];
  const top = 88, floor = 280, middle = (floor + top) / 2;
  const path = d => `<path d="${d}"/>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="4.8" stroke="none" fill="currentColor"/>`;
  function resistor(x, y, vertical) {
    let points = 'M-40 0';
    for (let i = 0; i < 8; i++) points += ' L' + (-35 + i * 10) + ' ' + (i % 2 ? 12 : -12);
    return `<g transform="translate(${x} ${y}) rotate(${vertical ? 90 : 0})">${path(points + ' L40 0')}</g>`;
  }
  function source(x, y, current, reverse) {
    return `<g transform="translate(${x} ${y}) rotate(${reverse ? 180 : 0})">
      <circle r="31"/>
      ${current ? '<path d="M0 16 V-14 M-8 -5 L0 -15 L8 -5" stroke-width="3.6"/>' :
      '<path d="M-6 -12 H6 M0 -18 V-6 M-6 13 H6" stroke-width="3"/>'}</g>`;
  }
  function arrow(x, y, angle) {
    return `<g class="current-arrow" transform="translate(${x} ${y}) rotate(${angle}) scale(.86)" fill="#ffcb72" stroke="#ffcb72" stroke-width="1.6"><path d="M-7 -7 L8 0 L-7 7 Z"/></g>`;
  }
  function text(x,y,value,size=20,fill='currentColor',anchor='middle',bold=true) {
    return `<text x="${x}" y="${y}" font-weight="${bold ? 700 : 400}" fill="${fill}" stroke="none" text-anchor="${anchor}" font-size="${size}" class="${String(value).length <= 4 ? 'short-label' : 'long-label'}">${value}</text>`;
  }
  function render(c, mini=false) {
    const cols = c.spec.columns;
    const shorten = id => C.subscript(id);
    const val = id => c.parts[id] + ' ' + C.unit(id);
    const labels = new Set();
    let wires = '', nodes = '', elements = '';
    const midground = 350;
    wires += path(`M${cols[0][0]} ${floor} H${cols.at(-1)[0]} M${midground} ${floor} v20 m-19 0 h38 m-32 8 h26 m-20 8 h14`);
    wires += dot(midground, floor);
    function component(id, shape, x, y, w, h) {
      if (mini) return shape;
      return `<g class="component" data-part="${id}" role="button" tabindex="0" aria-label="Edit ${id}, ${val(id)}">
        <title>Edit ${shorten(id)} · ${val(id)}</title>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" stroke="none" fill="transparent"/>${shape}</g>`;
    }
    for (const [i,[x,n,leg,link]] of cols.entries()) {
      const next = cols[i+1]?.[0];
      const left = i === 0, right = i === cols.length - 1;
      const value = val(leg);
      const isR = leg[0] === 'R';
      const r = isR ? 40 : 31;
      wires += path(`M${x} ${top} V${middle-r} M${x} ${middle+r} V${floor}`);
      if (!left && !right) {
        wires += dot(x,floor) + dot(x,top);
      }
      if (isR) {
        let body = resistor(x,middle,true);
        if (!mini) {
          const sign = right ? -1 : 1;
          const tx = x + sign * 26;
          const anchor = right ? 'end' : 'start';
          body += text(tx,middle-3,shorten(leg),17,'#aab7d0',anchor);
          body += text(tx,middle+22,value,20,'currentColor',anchor);
          wires += arrow(x,top+29,90);
        }
        elements += component(leg,body,x-21,middle-45,42,90);
      } else {
        let body = source(x,middle,leg[0] === 'I',C.direction(c.spec,leg) < 0);
        if (!mini) {
          // Stagger close or wide source labels below the adjacent resistor.
          const prev = cols[i-1];
          const stagger = right && prev && (x-prev[0] < 150 || String(c.parts[prev[2]]).length + String(c.parts[leg]).length > 3);
          const tx = x + (left ? 43 : stagger ? -15 : -45);
          const ty = middle + (stagger ? 51 : 0);
          const anchor = left ? 'start' : 'end';
          body += text(tx,ty-3,shorten(leg),17,'#aab7d0',anchor);
          body += text(tx,ty+22,value,20,'currentColor',anchor);
        }
        elements += component(leg,body,x-37,middle-37,74,74);
      }
      if (link) {
        const mid = (x+next)/2;
        wires += path(`M${x} ${top} H${mid-40} M${mid+40} ${top} H${next}`);
        let body = resistor(mid,top,false);
        if (!mini) {
          body += text(mid,top-31,shorten(link),17,'#aab7d0');
          body += text(mid,top+45,val(link),20);
          wires += arrow((x+mid-40)/2+(i ? 3 : 0),top,0);
        }
        elements += component(link,body,mid-49,top-54,98,106);
      } else if (next) wires += path(`M${x} ${top} H${next}`);
      if (typeof n === 'number' && !labels.has(n)) {
        let nx = x;
        if (leg.startsWith('I') && next && !link) nx = next;
        labels.add(n);
        const color = colors[n-1];
        nodes += `<g class="point point-${n}" fill="${color}" stroke="none">
          <circle cx="${nx}" cy="${top}" r="17" opacity=".16"/>
          <circle cx="${nx}" cy="${top}" r="9"/>
          ${mini ? '' : text(nx,top-30,C.label(n),26,color)}</g>`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 346" class="schematic" ${mini ? 'aria-hidden="true"' : 'role="group" aria-label="'+c.spec.name+' schematic"'}>
      <g fill="none" stroke="currentColor" stroke-width="${mini ? 5 : 3.1}" stroke-linejoin="round" stroke-linecap="round">
        ${wires}${elements}${nodes}
      </g></svg>`;
  }
  return {render};
});
