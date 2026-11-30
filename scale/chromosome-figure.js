// Why the zoom reaches a dividing cell: chromosome 2 between divisions, its DNA spread through
// the nucleus, and in metaphase, condensed into two sister chromatids on the spindle.
export function chromosomeFigure() {
  const ns = 'http://www.w3.org/2000/svg';
  const element = (kind, attrs, parent) => {
    const el = document.createElementNS(ns, kind);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    if (parent) parent.appendChild(el);
    return el;
  };
  const svg = element('svg', {viewBox:'0 0 310 158',width:'100%',role:'img',
    'aria-label':'Chromosome 2 in two states. Between divisions its DNA is spread through the nucleus, in an amber territory. In metaphase it is condensed into two gold sister chromatids joined at the centromere, lined up with the other chromosomes, shown blue, on the green spindle.'});
  const line = (d, stroke, width, opacity = 1) => element('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round','stroke-opacity':opacity},svg);
  const label = (x,y,content,size=10) => {
    const text = element('text',{x,y,fill:'#e5dfd3','font-family':'system-ui,sans-serif','font-size':size,'text-anchor':'middle'},svg);
    text.textContent=content;
  };
  element('rect',{x:0,y:0,width:310,height:158,rx:7,fill:'#171e21'},svg);
  // Between divisions: a nucleus, chromosome 2's territory in amber.
  element('ellipse',{cx:76,cy:68,rx:54,ry:47,fill:'#302d3c',stroke:'#8e8496','stroke-width':1},svg);
  element('ellipse',{cx:90,cy:73,rx:11,ry:9,fill:'#72658c'},svg);
  for(const [x,y,r] of [[51,60,8],[57,56,9],[62,60,6],[67,61,8],[70,67,7],[61,69,9],[54,67,6]]) {
    element('ellipse',{cx:x,cy:y,rx:r,ry:r*.82,fill:'#d99a65','fill-opacity':.8},svg);
    element('circle',{cx:x-2,cy:y-1,r:r*.28,fill:'#fad29c'},svg);
  }
  // Metaphase, as the zoom draws it, the way a fluorescence microscope shows it: the rounded
  // cell dark, its spindle green, the plate of chromosomes blue with red kinetochores, and
  // chromosome 2 picked out in gold, its two sisters pressed together, pinched at the centromere.
  element('circle',{cx:232,cy:68,r:56,fill:'#141019',stroke:'#f0c8d6','stroke-width':1,'stroke-opacity':.7},svg);
  for (const side of [-1, 1]) {
    const px = 232 + side * 40;
    for (let k = -6; k <= 6; k++) line(`M${px} 68 Q${232 + side * 16} ${68 + k * 6.5} ${232 + side * 4} ${68 + k * 7.2}`,'#5fe0a4',.7,.5);
    for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.2; line(`M${px} 68 L${px + side * 13 * Math.cos(a)} ${68 + 13 * Math.sin(a)}`,'#5fe0a4',.6,.35); }
    element('circle',{cx:px,cy:68,r:5,fill:'#5fe0a4','fill-opacity':.35},svg);
    element('circle',{cx:px,cy:68,r:2.2,fill:'#f4ffe0'},svg);
  }
  for (const [y,len,tilt] of [[23,8,2],[35,7,-2],[46,6,3],[91,7,2],[103,8,-3],[114,6,1]]) {
    line(`M${229 - tilt} ${y - len / 2} L${229 + tilt} ${y + len / 2}`,'#34499e',4.6); line(`M${235 - tilt} ${y - len / 2} L${235 + tilt} ${y + len / 2}`,'#4561c0',4.6);
    element('circle',{cx:225,cy:y,r:1.3,fill:'#ff5a7a'},svg); element('circle',{cx:239,cy:y,r:1.3,fill:'#ff5a7a'},svg);
  }
  line('M228 52 Q229 61 230.5 68 Q229 77 227 88','#c98d55',6.5);
  line('M236 52 Q235 61 233.5 68 Q235 77 237 88','#e7a64f',6.5);
  element('circle',{cx:226.5,cy:68,r:1.6,fill:'#ff5a7a'},svg); element('circle',{cx:237.5,cy:68,r:1.6,fill:'#ff5a7a'},svg);
  label(75,138,'Between divisions',13); label(75,153,'DNA spread through the nucleus',8.5);
  label(232,138,'Metaphase',13); label(232,153,'Two sister chromatids, on the spindle',8.5);
  return svg;
}
