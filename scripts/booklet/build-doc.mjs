// Rebuilds docs/BOOKLET_CHECK.md's last section from scripts/booklet/BookletToJson.ts, so the script
// in the guide is always the tested one. Run after editing the script:  node scripts/booklet/build-doc.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const docPath = join(here, '..', '..', 'docs', 'BOOKLET_CHECK.md');
const marker = '## 10. The script to copy';
const doc = readFileSync(docPath, 'utf8');
const head = doc.slice(0, doc.indexOf(marker));
const intro = 'Copy everything in the box below into the Office Scripts editor (section 3). The same file is in the repository as `scripts/booklet/BookletToJson.ts`.\n\n';
const script = readFileSync(join(here, 'BookletToJson.ts'), 'utf8').trimEnd();
writeFileSync(docPath, `${head}${marker}\n\n${intro}\`\`\`typescript\n${script}\n\`\`\`\n`);
console.log('docs/BOOKLET_CHECK.md updated');
