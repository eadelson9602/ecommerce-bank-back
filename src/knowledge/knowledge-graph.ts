export type NodeKind = 'context' | 'entity' | 'rule' | 'feature' | 'integration';

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  attributes: Record<string, string | number | boolean>;
}

export interface GraphEdge {
  from: string;
  to: string;
  relation: string;
}

export interface KnowledgeGraph {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
}

export function findNode(graph: KnowledgeGraph, id: string): GraphNode | undefined {
  return graph.nodes.find((node) => node.id === id);
}

export function nodesByKind(graph: KnowledgeGraph, kind: NodeKind): GraphNode[] {
  return graph.nodes.filter((node) => node.kind === kind);
}

export function outgoing(graph: KnowledgeGraph, id: string, relation?: string): GraphEdge[] {
  return graph.edges.filter((edge) => edge.from === id && matchesRelation(edge, relation));
}

export function targets(graph: KnowledgeGraph, id: string, relation: string): GraphNode[] {
  return outgoing(graph, id, relation).flatMap((edge) => {
    const node = findNode(graph, edge.to);
    return node === undefined ? [] : [node];
  });
}

export function danglingEdges(graph: KnowledgeGraph): GraphEdge[] {
  return graph.edges.filter((edge) => !hasBothEnds(graph, edge));
}

export function mergeGraphs(graphs: readonly KnowledgeGraph[]): KnowledgeGraph {
  return graphs.reduce(mergeOne, { nodes: [], edges: [] });
}

export function toMermaid(graph: KnowledgeGraph): string {
  const nodes = graph.nodes.map((node) => `  ${mermaidId(node.id)}["${node.label}"]`);
  const edges = graph.edges.map(
    (edge) => `  ${mermaidId(edge.from)} -->|${edge.relation}| ${mermaidId(edge.to)}`,
  );
  return ['flowchart LR', ...nodes, ...edges].join('\n');
}

function matchesRelation(edge: GraphEdge, relation: string | undefined): boolean {
  return relation === undefined || edge.relation === relation;
}

function hasBothEnds(graph: KnowledgeGraph, edge: GraphEdge): boolean {
  return findNode(graph, edge.from) !== undefined && findNode(graph, edge.to) !== undefined;
}

function mermaidId(id: string): string {
  return id.replaceAll(/[^a-zA-Z0-9]/g, '_');
}

function mergeOne(current: KnowledgeGraph, next: KnowledgeGraph): KnowledgeGraph {
  return {
    nodes: mergeNodes(current.nodes, next.nodes),
    edges: mergeEdges(current.edges, next.edges),
  };
}

function mergeNodes(left: readonly GraphNode[], right: readonly GraphNode[]): GraphNode[] {
  const nodes = new Map(left.map((node) => [node.id, node]));
  for (const node of right) {
    const previous = nodes.get(node.id);
    if (previous !== undefined && !sameNode(previous, node)) {
      throw new Error(`Nodo duplicado con datos distintos: ${node.id}`);
    }
    nodes.set(node.id, node);
  }
  return [...nodes.values()];
}

function mergeEdges(left: readonly GraphEdge[], right: readonly GraphEdge[]): GraphEdge[] {
  const edges = [...left];
  for (const edge of right) {
    if (!edges.some((current) => sameEdge(current, edge))) {
      edges.push(edge);
    }
  }
  return edges;
}

function sameNode(left: GraphNode, right: GraphNode): boolean {
  return left.kind === right.kind && left.label === right.label && sameAttributes(left, right);
}

function sameAttributes(left: GraphNode, right: GraphNode): boolean {
  const leftKeys = Object.keys(left.attributes).sort();
  const rightKeys = Object.keys(right.attributes).sort();
  return (
    leftKeys.join('\0') === rightKeys.join('\0') &&
    leftKeys.every((key) => left.attributes[key] === right.attributes[key])
  );
}

function sameEdge(left: GraphEdge, right: GraphEdge): boolean {
  return left.from === right.from && left.to === right.to && left.relation === right.relation;
}
