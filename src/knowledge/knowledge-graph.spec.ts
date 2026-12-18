import { describe, expect, it } from '@jest/globals';

import { checkoutKnowledgeGraph } from './checkout-knowledge.graph.js';
import {
  danglingEdges,
  findNode,
  nodesByKind,
  outgoing,
  targets,
  toMermaid,
  type KnowledgeGraph,
} from './knowledge-graph.js';

describe('grafo de conocimiento del checkout', () => {
  const graph = checkoutKnowledgeGraph;

  it('no deja aristas sueltas', () => {
    expect(danglingEdges(graph)).toEqual([]);
  });

  it('guarda las tarifas en centavos', () => {
    expect(attribute(graph, 'rule.base-fee', 'amountInCents')).toBe(290_000);
    expect(attribute(graph, 'rule.urban-shipping', 'amountInCents')).toBe(990_000);
    expect(attribute(graph, 'rule.national-shipping', 'amountInCents')).toBe(1_690_000);
    expect(attribute(graph, 'rule.express-shipping', 'amountInCents')).toBe(2_490_000);
    expect(attribute(graph, 'rule.express-shipping', 'alwaysCharged')).toBe(true);
    expect(attribute(graph, 'rule.free-shipping', 'thresholdInCents')).toBe(18_000_000);
  });

  it('fija la caché del catálogo y el tamaño de las fotos', () => {
    expect(attribute(graph, 'rule.catalog-cache', 'ttlSeconds')).toBe(30);
    expect(attribute(graph, 'rule.image-variants', 'small')).toBe(480);
    expect(attribute(graph, 'rule.image-variants', 'medium')).toBe(768);
    expect(attribute(graph, 'rule.image-variants', 'large')).toBe(1200);
  });

  it('acota la cantidad y la reserva', () => {
    expect(attribute(graph, 'rule.quantity', 'min')).toBe(1);
    expect(attribute(graph, 'rule.quantity', 'max')).toBe(10);
    expect(attribute(graph, 'rule.reservation-ttl', 'ttlMinutes')).toBe(15);
  });

  it('no almacena el número de tarjeta ni el CVV', () => {
    expect(attribute(graph, 'rule.no-card-data', 'storesPan')).toBe(false);
    expect(attribute(graph, 'rule.no-card-data', 'storesCvv')).toBe(false);
    expect(targets(graph, 'rule.no-card-data', 'constrains').map((node) => node.id)).toEqual([
      'integration.card-gateway',
    ]);
  });

  it('solo deja salir de pendiente hacia un estado final', () => {
    expect(targets(graph, 'rule.payment-pending', 'transitions-to').map((node) => node.id)).toEqual(
      [
        'rule.payment-approved',
        'rule.payment-declined',
        'rule.payment-voided',
        'rule.payment-error',
      ],
    );
  });

  it('encadena los features hasta el despliegue', () => {
    expect(targets(graph, 'feature.f7', 'precedes').map((node) => node.id)).toEqual(['feature.f8']);
    expect(targets(graph, 'feature.f8', 'precedes').map((node) => node.id)).toEqual(['feature.f9']);
    expect(nodesByKind(graph, 'feature')).toHaveLength(9);
  });

  it('dibuja nodos y relaciones en mermaid', () => {
    const diagram = toMermaid(graph);

    expect(diagram.startsWith('flowchart LR')).toBe(true);
    expect(diagram).toContain('entity_product["Producto"]');
    expect(diagram).toContain('entity_product -->|tracks| entity_inventory');
  });
});

describe('consultas sobre un grafo incompleto', () => {
  const graph: KnowledgeGraph = {
    nodes: [{ id: 'a', kind: 'entity', label: 'A', attributes: {} }],
    edges: [
      { from: 'a', to: 'missing', relation: 'sees' },
      { from: 'ghost', to: 'a', relation: 'sees' },
    ],
  };

  it('señala las aristas que apuntan a un nodo ausente', () => {
    expect(danglingEdges(graph)).toHaveLength(2);
    expect(targets(graph, 'a', 'sees')).toEqual([]);
    expect(outgoing(graph, 'a', 'other')).toEqual([]);
    expect(findNode(graph, 'absent')).toBeUndefined();
  });
});

function attribute(
  graph: KnowledgeGraph,
  id: string,
  key: string,
): string | number | boolean | undefined {
  return findNode(graph, id)?.attributes[key];
}
