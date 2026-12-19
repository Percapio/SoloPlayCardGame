import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

interface LedgerRow {
  path: string;
  origin: string;
  licence: string;
  date: string;
  sha256: string;
}

const PUBLIC_FOLDER = 'public';
const ledger = JSON.parse(readFileSync('assets-ledger.json', 'utf8')) as LedgerRow[];
const published = readdirSync(PUBLIC_FOLDER, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(PUBLIC_FOLDER, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

const FORBIDDEN_IN_SVG: ReadonlyArray<readonly [string, RegExp]> = [
  ['script', /<\s*(?:\w+:)?script/i],
  ['event attribute', /\son[a-z]+\s*=/i],
  ['foreignObject', /<\s*(?:\w+:)?foreignObject/i],
  ['DOCTYPE or ENTITY', /<!\s*(?:DOCTYPE|ENTITY)/i],
  ['@import', /@import/i],
  ['data: address', /data:/i],
  ['outside link', /\b(?:href|src)\s*=\s*(?:"(?!#)|'(?!#)|[^"'\s])/i],
  ['outside url()', /url\(\s*(?:&quot;|["'])?\s*(?!#|&quot;|["'\s])/i],
];
const faultsIn = (svg: string): string[] =>
  FORBIDDEN_IN_SVG.filter(([, pattern]) => pattern.test(svg)).map(([fault]) => fault);

describe('T13 assets and ledger', () => {
  it('has one ledger row per published file and no other', () => {
    expect(ledger.map((row) => row.path).sort()).toEqual(published);
  });

  it('holds 52 faces and the back', () => {
    expect(published).toHaveLength(53);
    expect(published).toContain('cards/back.svg');
  });

  it.each(ledger)('$path matches its row and is a safe picture', (row) => {
    const content = readFileSync(join(PUBLIC_FOLDER, row.path));
    expect(createHash('sha256').update(content).digest('hex')).toBe(row.sha256);
    expect([row.origin, row.licence, row.date].every((field) => field.length > 0)).toBe(true);
    expect(faultsIn(content.toString('utf8'))).toEqual([]);
  });

  it.each([
    ['script', '<svg><script>1</script></svg>'],
    ['event attribute', '<svg onload="run()"/>'],
    ['foreignObject', '<svg><foreignObject/></svg>'],
    ['DOCTYPE or ENTITY', '<!DOCTYPE svg><svg/>'],
    ['@import', '<svg><style>@import "x.css"</style></svg>'],
    ['data: address', '<svg><path fill="#fff" d="data:"/></svg>'],
    ['outside link', '<svg><use href="https://example.com/a.svg#b"/></svg>'],
    ['outside link', '<svg><image xlink:href=\'other.svg\'/></svg>'],
    ['outside url()', '<svg><rect fill="url(https://example.com/a.svg#b)"/></svg>'],
    ['outside url()', '<svg><style>rect { fill: url( "other.svg" ) }</style></svg>'],
  ])('reports %s in %s', (fault, svg) => {
    expect(faultsIn(svg)).toContain(fault);
  });

  it('accepts links and url() inside the file', () => {
    expect(faultsIn('<svg><use xlink:href="#a"/><g clip-path="url(#c)"/><g mask="url(\'#m\')"/></svg>')).toEqual([]);
  });
});
