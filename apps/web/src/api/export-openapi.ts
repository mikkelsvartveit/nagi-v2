import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildOpenAPIDocument } from './app.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, '../../../../packages/api-spec/openapi.json');
mkdirSync(dirname(outPath), { recursive: true });

const doc = buildOpenAPIDocument();
writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
console.log(`Wrote ${outPath}`);
