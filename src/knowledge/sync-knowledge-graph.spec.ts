import { describe, expect, it } from '@jest/globals';

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkoutKnowledgeGraph } from './checkout-knowledge.graph.js';
import { mergeGraphs, toMermaid, type KnowledgeGraph } from './knowledge-graph.js';
import { projectKnowledgeGraph } from './knowledge-graph.index.js';
import {
  discoverGraphFiles,
  importedGraphFiles,
  loadGraphs,
  readKnowledgeGraph,
  renderIndexSource,
  renderKnowledgeDocument,
  syncKnowledgeArtifacts,
  writeIfChanged,
} from './sync-knowledge-graph.js';

const knowledgeDir = import.meta.dirname;

describe('composición de los fragmentos', () => {
  it('funde nodos iguales y descarta aristas repetidas', () => {
    const node = { id: 'a', kind: 'entity' as const, label: 'A', attributes: { n: 1 } };
    const edge = { from: 'a', to: 'a', relation: 'sees' };
    const other = { from: 'a', to: 'b', relation: 'holds' };
    const merged = mergeGraphs([
      { nodes: [node], edges: [edge] },
      { nodes: [node], edges: [edge, other] },
    ]);

    expect(merged.nodes).toEqual([node]);
    expect(merged.edges).toEqual([edge, other]);
    expect(mergeGraphs([])).toEqual({ nodes: [], edges: [] });
  });

  it('rechaza un nodo repetido con otros datos', () => {
    const left = { id: 'a', kind: 'entity' as const, label: 'A', attributes: {} };
    const right = { id: 'a', kind: 'rule' as const, label: 'A', attributes: { extra: true } };
    const changed = { id: 'a', kind: 'entity' as const, label: 'B', attributes: { n: 2 } };
    const otherValue = { id: 'a', kind: 'entity' as const, label: 'A', attributes: { n: 2 } };

    expect(() => mergeGraphs([graphOf(left), graphOf(right)])).toThrow(/Nodo duplicado/);
    expect(() => mergeGraphs([graphOf(left), graphOf(changed)])).toThrow(/Nodo duplicado/);
    expect(() => mergeGraphs([graphOf(left), graphOf({ ...left, attributes: { n: 1 } })])).toThrow(
      /Nodo duplicado/,
    );
    expect(() =>
      mergeGraphs([graphOf({ ...left, attributes: { n: 1 } }), graphOf(otherValue)]),
    ).toThrow(/Nodo duplicado/);
  });
});

describe('fragmentos en disco', () => {
  it('exige el export knowledgeGraph', async () => {
    expect(
      readKnowledgeGraph({ knowledgeGraph: checkoutKnowledgeGraph }, 'ok.graph.ts').nodes,
    ).toBe(checkoutKnowledgeGraph.nodes);
    expect(() => readKnowledgeGraph({}, 'vacio.graph.ts')).toThrow(/knowledgeGraph/);
    expect(() => readKnowledgeGraph({ knowledgeGraph: { nodes: [] } }, 'parcial.graph.ts')).toThrow(
      /knowledgeGraph/,
    );
    expect(() =>
      readKnowledgeGraph({ knowledgeGraph: { nodes: [], edges: 'x' } }, 'mal.graph.ts'),
    ).toThrow(/knowledgeGraph/);
    expect(() => readKnowledgeGraph({ knowledgeGraph: null }, 'nulo.graph.ts')).toThrow(
      /knowledgeGraph/,
    );
    expect(() => readKnowledgeGraph({ knowledgeGraph: 'no' }, 'texto.graph.ts')).toThrow(
      /knowledgeGraph/,
    );

    const loaded = await loadGraphs(knowledgeDir, () =>
      Promise.resolve({ knowledgeGraph: emptyGraph() }),
    );
    expect(loaded).toEqual([emptyGraph()]);
  });

  it('escribe el índice y el documento solo cuando cambian', () => {
    const root = mkdtempSync(join(tmpdir(), 'knowledge-'));
    const knowledge = join(root, 'src', 'knowledge');
    mkdirSync(join(knowledge, 'pagos'), { recursive: true });
    writeFileSync(join(knowledge, 'nota.ts'), '');
    writeFileSync(join(knowledge, 'checkout.graph.ts'), '');
    writeFileSync(join(knowledge, 'pagos', 'pagos.graph.ts'), '');

    expect(discoverGraphFiles(knowledge)).toEqual(['checkout.graph.ts', 'pagos/pagos.graph.ts']);
    expect(() => syncKnowledgeArtifacts(root, [])).toThrow(/fragmento/);

    const first = syncKnowledgeArtifacts(root, [emptyGraph(), emptyGraph()]);
    const index = readFileSync(first.indexPath, 'utf8');
    expect(importedGraphFiles(index)).toEqual(['checkout.graph.ts', 'pagos/pagos.graph.ts']);
    expect(index).not.toContain('nota.ts');
    expect(readFileSync(first.documentPath, 'utf8')).toContain('pagos/pagos.graph.ts');
    expect(writeIfChanged(first.indexPath, index)).toBeUndefined();
    expect(syncKnowledgeArtifacts(root, [emptyGraph(), emptyGraph()]).indexPath).toBe(
      first.indexPath,
    );
  });
});

describe('grafo publicado del repositorio', () => {
  const files = discoverGraphFiles(knowledgeDir);

  it('el índice importado cubre cada fragmento', () => {
    const source = readFileSync(join(knowledgeDir, 'knowledge-graph.index.ts'), 'utf8');
    expect(importedGraphFiles(source)).toEqual(files);
    expect(source).toContain('npm run knowledge:sync');
  });

  it('el documento dibuja el grafo compuesto', () => {
    const document = readFileSync(
      join(knowledgeDir, '../../docs/grafo-de-conocimiento.md'),
      'utf8',
    );
    expect(document).toContain(toMermaid(projectKnowledgeGraph));
    expect(document).toContain(toMermaid(mergeGraphs([checkoutKnowledgeGraph])));
    for (const file of files) {
      expect(document).toContain(file);
    }
  });

  it('el render de un fragmento conserva su import', () => {
    const source = renderIndexSource(['checkout-knowledge.graph.ts']);
    const document = renderKnowledgeDocument(
      ['checkout-knowledge.graph.ts'],
      checkoutKnowledgeGraph,
    );
    expect(importedGraphFiles(source)).toEqual(['checkout-knowledge.graph.ts']);
    expect(document).toContain('```mermaid');
    expect(document).toContain(toMermaid(checkoutKnowledgeGraph));
  });
});

function graphOf(node: KnowledgeGraph['nodes'][number]): KnowledgeGraph {
  return { nodes: [node], edges: [] };
}

function emptyGraph(): KnowledgeGraph {
  return { nodes: [], edges: [] };
}
