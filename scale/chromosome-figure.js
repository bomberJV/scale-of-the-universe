// The same cell-cycle comparison as the main chromosome view.
export function chromosomeFigure() {
  const ns = 'http://www.w3.org/2000/svg';
  const element = (kind, attrs, parent) => {
    const el = document.createElementNS(ns, kind);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    if (parent) parent.appendChild(el);
    return el;
  };
  const svg = element('svg', {viewBox:'0 0 310 158',width:'100%',role:'img',
    'aria-label':'Chromosome 2 inside a nucleus in two cell-cycle states. An amber territory marks it in interphase. In early prophase its two sister chromatids join at the centromere.'});
  const line = (d, stroke, width) => element('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'},svg);
  const label = (x,y,content,size=10) => {
    const text = element('text',{x,y,fill:'#e5dfd3','font-family':'system-ui,sans-serif','font-size':size,'text-anchor':'middle'},svg);
    text.textContent=content;
  };
  element('rect',{x:0,y:0,width:310,height:158,rx:7,fill:'#171e21'},svg);
  element('ellipse',{cx:76,cy:68,rx:54,ry:47,fill:'#302d3c',stroke:'#8e8496','stroke-width':1},svg);
  element('ellipse',{cx:90,cy:73,rx:11,ry:9,fill:'#72658c'},svg);
  for(const [x,y,r] of [[51,60,8],[57,56,9],[62,60,6],[67,61,8],[70,67,7],[61,69,9],[54,67,6]]) {
    element('ellipse',{cx:x,cy:y,rx:r,ry:r*.82,fill:'#d99a65','fill-opacity':.8},svg);
    element('circle',{cx:x-2,cy:y-1,r:r*.28,fill:'#fad29c'},svg);
  }
  element('ellipse',{cx:232,cy:68,rx:59,ry:56,fill:'#302d3c',stroke:'#8e8496','stroke-width':1},svg);
  line('M210 23 Q214 43 229 63 Q232 70 220 90 L205 112','#987b97',12);
  line('M248 22 Q245 43 233 64 Q229 71 244 89 L259 109','#bd815f',12);
  line('M227 65 Q232 69 237 65','#f4d9a4',5);
  label(75,138,'Interphase',13); label(75,153,'One chromosome territory');
  label(232,138,'Early prophase',13); label(232,153,'Two sister chromatids');
  return svg;
}
