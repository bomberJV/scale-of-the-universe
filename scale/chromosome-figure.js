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
    'aria-label':'Chromosome 2 in two states. Between divisions its DNA is spread through the nucleus, in an amber territory. In metaphase it is condensed into two sister chromatids joined at the centromere, lined up with the other chromosomes on the spindle.'});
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
  // Metaphase: the rounded cell, its spindle, the plate of chromosomes, chromosome 2 in front.
  element('circle',{cx:232,cy:68,r:56,fill:'#2f2a35',stroke:'#c99aaa','stroke-width':1},svg);
  for (const side of [-1, 1]) {
    const px = 232 + side * 44;
    for (let k = -4; k <= 4; k++) line(`M${px} 68 L${232 - side * 4} ${68 + k * 10}`,'#a9e6d6',1,.55);
    element('circle',{cx:px,cy:68,r:3,fill:'#e9fbf4'},svg);
  }
  for (const [y,len] of [[24,14],[36,10],[48,12],[88,13],[100,9],[112,11]]) {
    line(`M229 ${y - len / 2} L229 ${y + len / 2}`,'#7a81b4',5); line(`M235 ${y - len / 2} L235 ${y + len / 2}`,'#8d93c4',5);
  }
  line('M226 50 Q227 60 230 68 Q227 78 224 90','#987b97',7);
  line('M238 50 Q237 60 234 68 Q237 78 240 90','#bd815f',7);
  element('circle',{cx:232,cy:68,r:2.6,fill:'#f4d9a4'},svg);
  label(75,138,'Between divisions',13); label(75,153,'DNA spread through the nucleus');
  label(232,138,'Metaphase',13); label(232,153,'Two sister chromatids, on the spindle');
  return svg;
}
