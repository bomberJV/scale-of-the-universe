// node shot.cjs URL out.png slider [w h dpr]
const { chromium } = require('playwright');
(async()=>{const [url,out,v,W=1280,H=800,D=1.5]=process.argv.slice(2);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:+W,height:+H},deviceScaleFactor:+D,reducedMotion:'reduce'});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(url);await p.waitForFunction(()=>document.querySelector('#here')?.textContent==='Times Square',null,{timeout:90000});
await p.locator('#scale').evaluate((el,x)=>{el.step='any';el.value=x;el.dispatchEvent(new Event('input',{bubbles:true}))},+v);await p.waitForTimeout(6000);
console.log(v, await p.locator('#width').textContent());
await p.locator('#view').screenshot({path:out}); await b.close();})();
