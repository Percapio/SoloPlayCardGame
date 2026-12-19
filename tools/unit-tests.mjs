// Starts Vitest 5.1.2 from the folder's real path. Started from a lower-case drive letter (d:\), as some
// terminals do, it loads itself twice and every test file fails to register.
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

process.chdir(realpathSync.native(process.cwd()));
await import(pathToFileURL(join(process.cwd(), 'node_modules/vitest/vitest.mjs')).href);
