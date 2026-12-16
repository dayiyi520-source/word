import { build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const outDir = resolve(root, 'dist-wechat');
const outFile = resolve(outDir, 'game.js');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [resolve(root, 'src/wechat/game.ts')],
  outfile: outFile,
  bundle: true,
  platform: 'neutral',
  format: 'cjs',
  target: ['es2020'],
  minify: true,
  sourcemap: false,
  legalComments: 'none',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
});

copyFileSync(resolve(root, 'src/wechat/game.json'), resolve(outDir, 'game.json'));
copyFileSync(resolve(root, 'src/wechat/project.config.json'), resolve(outDir, 'project.config.json'));

const optionalAssetDirs = ['audio', 'share'];
const copiedAssets = [];
for (const sub of optionalAssetDirs) {
  const srcDir = resolve(root, 'public/assets', sub);
  if (existsSync(srcDir)) {
    const destDir = resolve(outDir, 'assets', sub);
    mkdirSync(destDir, { recursive: true });
    cpSync(srcDir, destDir, { recursive: true });
    copiedAssets.push(`assets/${sub}`);
  }
}

const bundledCode = readFileSync(outFile, 'utf8');
const forbiddenPatterns = [
  { label: 'document.', re: /\bdocument\./ },
  { label: 'window.', re: /\bwindow\./ },
  { label: 'localStorage', re: /\blocalStorage\b/ },
  { label: 'createElement', re: /\bcreateElement\b/ },
  { label: 'AudioContext', re: /\b(AudioContext|webkitAudioContext)\b/ },
];
const leaked = forbiddenPatterns.filter((p) => p.re.test(bundledCode)).map((p) => p.label);

if (leaked.length > 0) {
  console.error(`[build:wechat] ERROR: Forbidden DOM/Web tokens leaked into dist-wechat/game.js: ${leaked.join(', ')}`);
  process.exit(1);
}

const kb = (Buffer.byteLength(bundledCode, 'utf8') / 1024).toFixed(1);
const assetNote = copiedAssets.length > 0 ? ` + ${copiedAssets.join(', ')}` : ' (WebAudio synth mode)';
console.log(
  `[build:wechat] OK -> dist-wechat/game.js (${kb} KB), game.json, project.config.json${assetNote} | 0 DOM leaks`
);
