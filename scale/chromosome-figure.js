// Why the zoom reaches a dividing cell: chromosome 2 between divisions, its DNA spread through
// the nucleus of a flat cell, and in metaphase, with the nucleus gone and the cell rounded up,
// condensed into two sister chromatids on the spindle.
export function chromosomeFigure() {
  const ns = 'http://www.w3.org/2000/svg';
  const element = (kind, attrs, parent) => {
    const el = document.createElementNS(ns, kind);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    if (parent) parent.appendChild(el);
    return el;
  };
  const svg = element('svg', {viewBox:'0 0 310 158',width:'100%',role:'img',
    'aria-label':'Chromosome 2 in two states. Between divisions its DNA is spread through the nucleus, in an amber territory, inside a flat cell. In metaphase the nucleus is gone: the cell has rounded up, and chromosome 2, condensed into two sister chromatids joined at the centromere, is lined up with the other chromosomes on the faint spindle.'});
  const line = (d, stroke, width, opacity = 1) => element('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round','stroke-opacity':opacity},svg);
  const label = (x,y,content,size=10) => {
    const text = element('text',{x,y,fill:'#e5dfd3','font-family':'system-ui,sans-serif','font-size':size,'text-anchor':'middle'},svg);
    text.textContent=content;
  };
  element('rect',{x:0,y:0,width:310,height:158,rx:7,fill:'#171e21'},svg);
  // Between divisions: a flat cell, its nucleus inside it, chromosome 2's territory in amber.
  element('path',{d:'M14 70 L30 22 L92 12 L140 34 L146 98 L118 124 L40 120 Z',fill:'#8e6a58',stroke:'#c9a48e','stroke-width':1},svg);
  element('ellipse',{cx:78,cy:68,rx:40,ry:34,fill:'#6e5048',stroke:'#4a342e','stroke-width':1.2},svg);
  element('ellipse',{cx:92,cy:74,rx:8,ry:6.5,fill:'#4a342e'},svg);
  for(const [x,y,r] of [[59,62,6],[64,58,7],[68,62,5],[72,63,6],[74,68,5],[66,70,7],[60,68,5]]) {
    element('ellipse',{cx:x,cy:y,rx:r,ry:r*.82,fill:'#d99a65','fill-opacity':.8},svg);
    element('circle',{cx:x-2,cy:y-1,r:r*.28,fill:'#fad29c'},svg);
  }
  // Metaphase, as the zoom draws it, unstained: the cell rounded up and clearer, no nucleus, the
  // chromosomes dense and dark across the middle on a faint spindle, chromosome 2 among them.
  element('circle',{cx:232,cy:68,r:56,fill:'#a07e6a',stroke:'#e3c4b0','stroke-width':1,'stroke-opacity':.8},svg);
  for (const side of [-1, 1]) {
    const px = 232 + side * 40;
    for (let k = -6; k <= 6; k++) line(`M${px} 68 Q${232 + side * 16} ${68 + k * 6.5} ${232 + side * 4} ${68 + k * 7.2}`,'#d8c0ac',.7,.55);
    for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.2; line(`M${px} 68 L${px + side * 13 * Math.cos(a)} ${68 + 13 * Math.sin(a)}`,'#d8c0ac',.6,.4); }
    element('circle',{cx:px,cy:68,r:2.2,fill:'#6e564a'},svg);
  }
  for (const [y,len,tilt] of [[23,8,2],[35,7,-2],[46,6,3],[91,7,2],[103,8,-3],[114,6,1]]) {
    line(`M${229 - tilt} ${y - len / 2} L${229 + tilt} ${y + len / 2}`,'#3e2238',4.6); line(`M${235 - tilt} ${y - len / 2} L${235 + tilt} ${y + len / 2}`,'#4a2a44',4.6);
  }
  line('M228 52 Q229 61 230.5 68 Q229 77 227 88','#3e2238',6.5);
  line('M236 52 Q235 61 233.5 68 Q235 77 237 88','#4a2a44',6.5);
  label(75,138,'Between divisions',13); label(75,153,'DNA spread through the nucleus',8.5);
  label(232,138,'Metaphase',13); label(232,153,'No nucleus: chromatids on the spindle',8.5);
  return svg;
}
