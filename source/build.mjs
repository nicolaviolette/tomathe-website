// Baut die fertige Website nach dist/  –  Aufruf: npm install && npm run build
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let esbuild;
try { esbuild = await import('esbuild'); } catch { esbuild = await import('/opt/npm-tools/node_modules/esbuild/lib/main.js'); }
let K;
try { K = path.dirname(require.resolve('katex/dist/katex.min.css')); } catch { K = '/opt/npm-tools/node_modules/katex/dist'; }
const out = 'dist';
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out + '/katex/fonts', { recursive: true });
fs.cpSync('public', out, { recursive: true });
let css = fs.readFileSync(K + '/katex.min.css', 'utf8').replace(/,url\(fonts\/[^)]+\.(woff|ttf)\) format\("(woff|truetype)"\)/g, '');
fs.writeFileSync(out + '/katex/katex.min.css', css);
for (const f of fs.readdirSync(K + '/fonts')) if (f.endsWith('.woff2')) fs.copyFileSync(`${K}/fonts/${f}`, `${out}/katex/fonts/${f}`);
const v = Date.now().toString(36);
await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.argv.includes('--dev'), format: 'esm', target: ['es2020'], outfile: out + '/app.js', nodePaths: ['/opt/npm-tools/node_modules'], logLevel: 'warning' });
fs.copyFileSync('src/style.css', out + '/style.css');
const html = fs.readFileSync('src/index.html', 'utf8').replaceAll('__V__', v);
fs.writeFileSync(out + '/index.html', html);
fs.writeFileSync(out + '/404.html', html);
console.log('fertig:', (fs.statSync(out + '/app.js').size / 1024).toFixed(0), 'KB app.js');
