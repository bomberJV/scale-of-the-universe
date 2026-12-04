// Build the phone preview from the current page, not a historical generated HTML file.
// Run from the repo root: node tools/dev/phone-build.cjs [output.html]
// Needs typescript. Code, CSS and stills are embedded; runtime audio, the borough
// map and deep-star data continue to load beside this file in the same revision.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const scale = path.join(root, 'scale');
const output = path.resolve(process.argv[2] || path.join(scale, 'phone.html'));
const source = fs.readFileSync(path.join(scale, 'index.html'), 'utf8');
const read = relative => fs.readFileSync(path.resolve(scale, relative), 'utf8');
const escapeScript = text => text.replace(/<\/script/gi, '<\\/script');
const script = (name, text) => `<script data-preview-source="${name}">${escapeScript(text)}</script>`;
const sources = [];

// Capture exactly the source page's script order, including card.js and
// canvas2d.js before journey.js. All run after the complete DOM exists.
let html = source.replace(/<script\b([^>]*)\bsrc="([^"]+)"([^>]*)><\/script>/g, (tag, before, file, after) => {
  sources.push({ file, module: /\btype="module"/.test(before + after) });
  return '';
});
if (!sources.some(entry => entry.file === 'app.js' && entry.module)) throw new Error('Missing app module');
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  (tag, file) => `<style data-preview-source="${file}">${read(file)}</style>`);
html = html.replace(/(<img\b[^>]*\bsrc=")([^":]+)(")/g, (tag, before, file, after) => {
  const ext = path.extname(file).slice(1);
  const mime = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' }[ext];
  if (!mime) throw new Error(`Unsupported preview image: ${file}`);
  return before + `data:${mime};base64,` + fs.readFileSync(path.resolve(scale, file)).toString('base64') + after;
});
html = html.replaceAll('href="../index.html"', 'href="https://brandonfhuang.com/projects/"');

const modules = fs.readdirSync(scale).filter(name => name.endsWith('.js')).sort();
const compiled = modules.map(name => {
  const input = read(name).replace(/import\.meta\.url/g, 'document.baseURI');
  const result = ts.transpileModule(input, {
    fileName: name,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  // A runtime import that escapes the bundle is a build error, not a broken preview.
  for (const match of result.outputText.matchAll(/\brequire\(["']([^"']+)["']\)/g)) {
    if (!match[1].startsWith('./') || !modules.includes(match[1].slice(2))) {
      throw new Error(`Unbundled import ${match[1]} in ${name}`);
    }
  }
  return `${JSON.stringify('./' + name)}:function(require,exports){\n${result.outputText}\n}`;
}).join(',\n');

const scripts = sources.map(({ file, module }) => {
  if (module) {
    if (file !== 'app.js') throw new Error(`Unexpected page module: ${file}`);
    return script(file, `(()=>{const modules={${compiled}};const cache=new Map();
function require(name){if(!cache.has(name)){if(!modules[name])throw new Error('Missing preview module: '+name);const exports={};cache.set(name,exports);modules[name](require,exports);}return cache.get(name);}
require('./app.js');})();`);
  }
  let text = read(file);
  if (file === '../home/journey.js') {
    // Inline scripts have no currentScript.src, so keep its assets at the page's
    // normal home/stars-deep location instead of relative to scale/.
    const original = ":'stars-deep/';";
    if (!text.includes(original)) throw new Error('Deep-star asset base changed; update the preview build');
    text = text.replace(original, ":'../home/stars-deep/';");
  }
  return script(file, text);
}).join('\n');
if (!html.includes('</body>')) throw new Error('Missing page body');
html = html.replace('</body>', `${scripts}\n</body>`);
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, html);
console.log(`Built ${path.relative(root, output)}: ${modules.length} modules, ${sources.length} scripts, ${Buffer.byteLength(html)} bytes`);
