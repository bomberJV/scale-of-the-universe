// Rebuild scale/phone.html (one self-contained file for iPhone previews) from the 857581f single-file build
// and the working tree. Run from the repo root: node tools/dev/phone-build.cjs. Needs the typescript package
// (npm i -g typescript) and the branch preview/iphone-orbit-857581f2 (the old build is read from it).
const ts=(()=>{ for (const p of ['typescript','/opt/node22/lib/node_modules/typescript']) { try { return require(p); } catch {} } throw 'typescript not found: npm i -g typescript'; })(), fs=require('fs'), {execSync}=require('child_process');
const BASE='857581f', git = p => execSync(`git show ${BASE}:${p}`,{encoding:'utf8',maxBuffer:1e8});
const tr = src => ts.transpileModule(src.replace(/import\.meta\.url/g, 'document.baseURI'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText.trimEnd();
let html; try { html = fs.readFileSync('/tmp/phone_old.html','utf8'); } catch { execSync('git fetch -q origin preview/iphone-orbit-857581f2'); html = execSync('git show FETCH_HEAD:scale/phone.html',{encoding:'utf8',maxBuffer:1e8}); }
const changed = execSync(`git diff --name-only ${BASE} -- home scale`,{encoding:'utf8'}).trim().split('\n');
const added = execSync(`git diff --name-only --diff-filter=A ${BASE} -- scale`,{encoding:'utf8'}).trim().split('\n').filter(Boolean);
const head = name => `"./${name}":function(require,exports){\n`;
const block = name => { const s = html.indexOf(head(name)); if (s<0) return null; const b = s+head(name).length; let e = html.indexOf('\n},\n"./', b); if (e<0) e = html.indexOf('\n}};', b); return [b,e]; };
for (const f of changed) {
  if (f.startsWith('home/') && f.endsWith('.js')) {
    let old; try { old = git(f); } catch { console.log('new home script (inlined below if the page loads it)', f); continue; }
    if (html.split(old).length !== 2) throw 'verbatim '+f;
    html = html.replace(old, () => fs.readFileSync(f,'utf8')); console.log('script', f);
  } else if (/^scale\/[^/]+\.js$/.test(f) && !added.includes(f)) {
    const name = f.slice(6), r = block(name); if (!r) { console.log('skip (not in bundle)', f); continue; }
    html = html.slice(0,r[0]) + tr(fs.readFileSync(f,'utf8')) + html.slice(r[1]); console.log('module', f);
  }
}
for (const f of added) if (f.endsWith('.js')) {
  const name = f.slice(6), at = html.indexOf('const modules={') + 'const modules={'.length;
  html = html.slice(0,at) + head(name) + tr(fs.readFileSync(f,'utf8')) + '\n},\n' + html.slice(at); console.log('new module', f);
}
// Every other module of scale/ that the bundle lacks (galaxies.js, loaded with import(), was never in it).
for (const f of fs.readdirSync('scale').filter(n => n.endsWith('.js'))) {
  if (html.includes(head(f))) continue;
  const at = html.indexOf('const modules={') + 'const modules={'.length;
  html = html.slice(0,at) + head(f) + tr(fs.readFileSync('scale/' + f,'utf8')) + '\n},\n' + html.slice(at); console.log('missing module', f);
}
// The graphics-card module (gpu/card.js), a classic script, ahead of every other script.
if (fs.existsSync('gpu/card.js') && !html.includes('const studioCard = (() =>')) {
  const at = html.indexOf('<script'); html = html.slice(0, at) + '<script>' + fs.readFileSync('gpu/card.js', 'utf8') + '</script>' + html.slice(at); console.log('script gpu/card.js');
}
// Classic scripts the page loads that the old build lacks (gpu/canvas2d.js, home/red/sizes-gl.js): inlined
// before the closing body, in the page's order (they run before the deferred module).
for (const m of fs.readFileSync('scale/index.html','utf8').matchAll(/<script src="\.\.\/((?:gpu|home)\/[^"]+\.js)"/g)) {
  const f = m[1], src = fs.readFileSync(f, 'utf8');
  if (f === 'gpu/card.js' || html.includes(src.slice(0, 400))) continue;
  const at = html.lastIndexOf('</body>'); html = html.slice(0, at) + '<script>' + src + '</script>' + html.slice(at); console.log('script (new)', f);
}
// Deep star shells: inline, journey.js has no script address, so point it at the repo's folder.
html = html.replace(":'stars-deep/';", ":'../home/stars-deep/';");
// Page text: the sources section, and the stills.
const newIndex = fs.readFileSync('scale/index.html','utf8'), cut = s => s.slice(s.indexOf('<details>'), s.indexOf('</details>'));
const oldDetails = cut(git('scale/index.html')); if (html.split(oldDetails).length !== 2) throw 'details';
html = html.replace(oldDetails, () => cut(newIndex));
const uri = f => 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64');
html = html.replace(/<img src="data:image\/webp;base64,[^"]+" alt="Cell nucleus at a frame width of 16 micrometres" loading="lazy"><figcaption>Cell nucleus &middot; 16 micrometres<\/figcaption>/,
  () => `<img src="${uri('scale/stills/dividing-cell.webp')}" alt="A skin cell dividing, in metaphase, at a frame width of 15 micrometres" loading="lazy"><figcaption>Dividing cell &middot; 15 micrometres</figcaption>`);
html = html.replace(/<img src="data:image\/webp;base64,[^"]+" alt="Chromosome at a frame width/, () => `<img src="${uri('scale/stills/chromosome.webp')}" alt="Chromosome at a frame width`);
if (!html.includes('Dividing cell &middot; 15')) throw 'still';
for (const f of changed) if (/^scale\/[^/]+\.(css|html)$/.test(f) && !/index\.html|phone\.html/.test(f)) console.log('WARNING unhandled', f);
fs.writeFileSync('scale/phone.html', html); console.log('built', html.length);
