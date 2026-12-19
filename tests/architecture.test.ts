import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const IMPORTED = /\b(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name));
}

// Where an import leads, as a path from the project's root, or the package's name.
function targetOf(file: string, specifier: string): string {
  if (!specifier.startsWith('.')) return `package ${specifier}`;
  const named = resolve(dirname(file), specifier);
  const found = [named, `${named}.ts`, join(named, 'index.ts')].find(
    (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false,
  );
  return relative('.', found ?? named).split(sep).join('/');
}

function importsOf(folder: string): Array<{ file: string; target: string }> {
  return sourceFiles(folder).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(IMPORTED)].map((match) => ({ file, target: targetOf(file, match[1]!) })),
  );
}

describe('T8 layering', () => {
  it('keeps src/core to itself', () => {
    const imports = importsOf('src/core');
    expect(imports.length).toBeGreaterThan(5);
    expect(imports.filter(({ target }) => !target.startsWith('src/core/'))).toEqual([]);
  });

  it.each(['Math.random', 'Date', 'performance', 'crypto', 'fetch', 'localStorage'])('keeps %s out of src/core', (name) => {
    const named = new RegExp(`\\b${name.replace('.', '\\.')}\\b`);
    expect(sourceFiles('src/core').filter((file) => named.test(readFileSync(file, 'utf8')))).toEqual([]);
  });

  it('lets src/ui import only itself and src/core/index.ts', () => {
    const imports = importsOf('src/ui');
    expect(imports.length).toBeGreaterThan(0);
    expect(
      imports.filter(({ target }) => !target.startsWith('src/ui/') && target !== 'src/core/index.ts'),
    ).toEqual([]);
  });
});
