// A comparison of cell-cycle states in the note. The main frame stays in interphase.
export function chromosomeFigure() {
  const ns = 'http://www.w3.org/2000/svg';
  const element = (kind, attrs, parent) => {
    const el = document.createElementNS(ns, kind);
    for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    if (parent) parent.appendChild(el);
    return el;
  };
  const svg = element('svg', {viewBox:'0 0 310 158',width:'100%',role:'img',
    'aria-label':'Interphase chromosome occupying a folded territory, beside a duplicated chromosome condensed for division. Its two sister chromatids join at the centromere.'});
  const line = (d, stroke, width) => element('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'},svg);
  const label = (x,y,content,size=10) => {
    const text = element('text',{x,y,fill:'#e5dfd3','font-family':'system-ui,sans-serif','font-size':size,'text-anchor':'middle'},svg);
    text.textContent=content;
  };
  element('rect',{x:0,y:0,width:310,height:158,rx:7,fill:'#171e21'},svg);
  element('ellipse',{cx:76,cy:68,rx:54,ry:47,fill:'#302d3c',stroke:'#8e8496','stroke-width':1},svg);
  let path='';
  for (let i=0;i<=360;i++) {
    const a=i/360;
    const x=75+Math.sin(a*25)*23+Math.sin(a*62+.8)*9+Math.cos(a*113)*4;
    const y=68+Math.cos(a*20)*22+Math.sin(a*73)*8+Math.cos(a*49)*3;
    path+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)+' ';
  }
  line(path,'#eeb483',1.7);
  line('M210 23 Q214 43 229 63 Q232 70 220 90 L205 112','#de8e62',12);
  line('M248 22 Q245 43 233 64 Q229 71 244 89 L259 109','#f1bc87',12);
  line('M227 65 Q232 69 237 65','#f4d9a4',5);
  label(75,132,'Interphase',13); label(75,147,'One chromosome territory');
  label(232,132,'Cell division',13); label(232,147,'Two sister chromatids');
  return svg;
}
