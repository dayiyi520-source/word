import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { extname, relative, resolve } from 'node:path';

const root = process.cwd();
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.html', '.css', '.json']);

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

function collectSourceText() {
  const codeFiles = [
    ...walkFiles(resolve(root, 'src')).filter((f) => CODE_EXTS.has(extname(f).toLowerCase())),
    resolve(root, 'index.html'),
  ].filter((f) => existsSync(f));
  return codeFiles.map((f) => readFileSync(f, 'utf8')).join('\n');
}

const sourceCorpus = collectSourceText();
const assetDirs = [resolve(root, 'public'), resolve(root, 'src/assets')];
const unreferencedNonAiStudio = [];
let removedCount = 0;

for (const dir of assetDirs) {
  const files = walkFiles(dir).filter((f) => IMAGE_EXTS.has(extname(f).toLowerCase()));
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, '/');
    const basename = rel.split('/').pop() || '';
    const isReferenced =
      sourceCorpus.includes(rel) ||
      sourceCorpus.includes(rel.replace(/^public\//, '')) ||
      (basename.length > 0 && sourceCorpus.includes(basename));

    if (isReferenced) continue;

    if (rel.startsWith('public/assets/aistudio/')) {
      rmSync(file, { force: true });
      removedCount += 1;
      console.log(`[check-assets] Removed unreferenced chat attachment: ${rel}`);
    } else {
      unreferencedNonAiStudio.push(rel);
    }
  }
}

// Clean up empty public/assets/aistudio directory if present
const aiStudioDir = resolve(root, 'public/assets/aistudio');
if (existsSync(aiStudioDir) && readdirSync(aiStudioDir).length === 0) {
  rmSync(aiStudioDir, { recursive: true, force: true });
}

if (unreferencedNonAiStudio.length > 0) {
  console.error(
    `[check-assets] ERROR: Found unreferenced image asset(s) not used in renderer/code:\n  - ${unreferencedNonAiStudio.join('\n  - ')}`
  );
  process.exit(1);
}

console.log(
  `[check-assets] OK (cleaned ${removedCount} unreferenced attachment(s), 0 dead image assets)`
);
