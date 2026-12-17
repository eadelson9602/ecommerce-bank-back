import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { mergeGraphs, toMermaid, type KnowledgeGraph } from './knowledge-graph.js';

export const KNOWLEDGE_INDEX = 'knowledge-graph.index.ts';
export const KNOWLEDGE_DOCUMENT = 'docs/grafo-de-conocimiento.md';

export function discoverGraphFiles(directory: string): string[] {
  return walk(directory)
    .filter((file) => file.endsWith('.graph.ts'))
    .map((file) => relative(directory, file).split('\\').join('/'))
    .sort();
}

export function renderIndexSource(files: readonly string[]): string {
  const imports = files.map((file, index) => importLine(file, index));
  return [
    '// Generado por npm run knowledge:sync. No editar a mano.',
    ...imports,
    "import { mergeGraphs } from './knowledge-graph.js';",
    '',
    `export const knowledgeGraphSources = [${quotedList(files)}] as const;`,
    '',
    `export const projectKnowledgeGraph = ${mergeCall(files)};`,
    '',
  ].join('\n');
}

export function renderKnowledgeDocument(sources: readonly string[], graph: KnowledgeGraph): string {
  const list = sources.map((source) => `- \`src/knowledge/${source}\``).join('\n');
  return [
    '# Grafo de conocimiento',
    '',
    'Generado por `npm run knowledge:sync` desde cada fragmento `*.graph.ts`. No editar a mano.',
    '',
    'Fuentes:',
    '',
    list,
    '',
    '```mermaid',
    toMermaid(graph),
    '```',
    '',
  ].join('\n');
}

export function importedGraphFiles(source: string): string[] {
  return [...source.matchAll(/from\s+'\.\/([^']+)\.js'/g)]
    .map((match) => `${match[1] ?? ''}.ts`)
    .filter((file) => file.endsWith('.graph.ts'));
}

export function readKnowledgeGraph(moduleExports: object, file: string): KnowledgeGraph {
  const record: Record<string, unknown> = { ...moduleExports };
  if (!isKnowledgeGraph(record['knowledgeGraph'])) {
    throw new Error(`${file} debe exportar knowledgeGraph`);
  }
  return record['knowledgeGraph'];
}

export async function loadGraphs(
  directory: string,
  load: (file: string) => Promise<object>,
): Promise<KnowledgeGraph[]> {
  const graphs: KnowledgeGraph[] = [];
  for (const file of discoverGraphFiles(directory)) {
    graphs.push(readKnowledgeGraph(await load(file), file));
  }
  return graphs;
}

export function syncKnowledgeArtifacts(
  root: string,
  graphs: readonly KnowledgeGraph[],
): { indexPath: string; documentPath: string } {
  const knowledgeDir = join(root, 'src', 'knowledge');
  const files = discoverGraphFiles(knowledgeDir);
  assertSameCount(files, graphs);
  const indexPath = join(knowledgeDir, KNOWLEDGE_INDEX);
  const documentPath = join(root, KNOWLEDGE_DOCUMENT);
  writeIfChanged(indexPath, renderIndexSource(files));
  writeIfChanged(documentPath, renderKnowledgeDocument(files, mergeGraphs(graphs)));
  return { indexPath, documentPath };
}

export function writeIfChanged(path: string, contents: string): string | undefined {
  if (readIfExists(path) === contents) {
    return undefined;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents);
  return path;
}

function assertSameCount(files: readonly string[], graphs: readonly KnowledgeGraph[]): void {
  if (files.length !== graphs.length) {
    throw new Error('Cada fragmento debe aportar un grafo');
  }
}

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function importLine(file: string, index: number): string {
  const specifier = `./${file.replace(/\.ts$/, '.js')}`;
  return `import { knowledgeGraph as graph${index} } from '${specifier}';`;
}

function quotedList(files: readonly string[]): string {
  return files.map((file) => `'${file}'`).join(', ');
}

function mergeCall(files: readonly string[]): string {
  return `mergeGraphs([${files.map((_, index) => `graph${index}`).join(', ')}])`;
}

function readIfExists(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

function isKnowledgeGraph(value: unknown): value is KnowledgeGraph {
  return isUnknownRecord(value) && Array.isArray(value['nodes']) && Array.isArray(value['edges']);
}

function isUnknownRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
