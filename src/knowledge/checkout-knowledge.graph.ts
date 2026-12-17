import type { GraphEdge, GraphNode, KnowledgeGraph } from './knowledge-graph.js';

const contexts: GraphNode[] = [
  node('context.catalog', 'context', 'Catálogo'),
  node('context.checkout', 'context', 'Checkout'),
  node('context.identity', 'context', 'Identidad'),
  node('context.payments', 'context', 'Pagos'),
  node('context.deliveries', 'context', 'Entregas'),
];

const entities: GraphNode[] = [
  node('entity.product', 'entity', 'Producto'),
  node('entity.inventory', 'entity', 'Inventario'),
  node('entity.customer', 'entity', 'Cliente'),
  node('entity.checkout-session', 'entity', 'Sesión de checkout'),
  node('entity.checkout-line', 'entity', 'Línea de checkout'),
  node('entity.stock-reservation', 'entity', 'Reserva de stock'),
  node('entity.payment', 'entity', 'Pago'),
  node('entity.delivery', 'entity', 'Entrega'),
];

const rules: GraphNode[] = [
  node('rule.base-fee', 'rule', 'Tarifa base', { amountInCents: 290_000, currency: 'COP' }),
  node('rule.urban-shipping', 'rule', 'Envío urbano', { amountInCents: 990_000, currency: 'COP' }),
  node('rule.national-shipping', 'rule', 'Envío nacional', {
    amountInCents: 1_690_000,
    currency: 'COP',
  }),
  node('rule.express-shipping', 'rule', 'Envío express', {
    amountInCents: 2_490_000,
    currency: 'COP',
    alwaysCharged: true,
  }),
  node('rule.free-shipping', 'rule', 'Envío gratis', { thresholdInCents: 18_000_000 }),
  node('rule.quantity', 'rule', 'Cantidad por línea', { min: 1, max: 10 }),
  node('rule.reservation-ttl', 'rule', 'Vigencia de la reserva', { ttlMinutes: 15 }),
  node('rule.payment-pending', 'rule', 'Pago pendiente'),
  node('rule.payment-approved', 'rule', 'Pago aprobado'),
  node('rule.payment-declined', 'rule', 'Pago rechazado'),
  node('rule.payment-voided', 'rule', 'Pago anulado'),
  node('rule.payment-error', 'rule', 'Pago con error'),
  node('rule.no-card-data', 'rule', 'Sin datos de tarjeta', { storesPan: false, storesCvv: false }),
  node('rule.catalog-cache', 'rule', 'Caché del catálogo', { ttlSeconds: 30 }),
  node('rule.image-variants', 'rule', 'Variantes de imagen', {
    small: 480,
    medium: 768,
    large: 1200,
  }),
  node('rule.existing-email', 'rule', 'Correo ya registrado', { requiresLogin: true }),
  node('rule.reserve-before-charge', 'rule', 'Reserva antes del cobro', { locksInventory: true }),
  node('rule.single-settlement', 'rule', 'Cierre único del pago', { from: 'PENDING' }),
  node('rule.request-limit', 'rule', 'Límite de peticiones', {
    login: true,
    register: true,
    charge: true,
    tracking: true,
  }),
];

const features: GraphNode[] = [
  node('feature.f1', 'feature', 'F1 Fundación'),
  node('feature.f2', 'feature', 'F2 Catálogo'),
  node('feature.f3', 'feature', 'F3 Carrito y sesión'),
  node('feature.f4', 'feature', 'F4 Identidad'),
  node('feature.f5', 'feature', 'F5 Entrega, tarjeta y resumen'),
  node('feature.f6', 'feature', 'F6 Reserva y cobro'),
  node('feature.f7', 'feature', 'F7 Cierre del pago'),
  node('feature.f8', 'feature', 'F8 Cobertura OWASP'),
  node('feature.f9', 'feature', 'F9 Calidad y despliegue'),
];

const integrations: GraphNode[] = [
  node('integration.card-gateway', 'integration', 'Pasarela de tarjeta'),
];

const structure: GraphEdge[] = [
  edge('context.catalog', 'entity.product', 'contains'),
  edge('context.catalog', 'entity.inventory', 'contains'),
  edge('context.checkout', 'entity.checkout-session', 'contains'),
  edge('context.checkout', 'entity.checkout-line', 'contains'),
  edge('context.checkout', 'entity.stock-reservation', 'contains'),
  edge('context.identity', 'entity.customer', 'contains'),
  edge('context.payments', 'entity.payment', 'contains'),
  edge('context.deliveries', 'entity.delivery', 'contains'),
  edge('entity.product', 'entity.inventory', 'tracks'),
  edge('entity.customer', 'entity.checkout-session', 'places'),
  edge('entity.checkout-session', 'entity.checkout-line', 'contains'),
  edge('entity.checkout-line', 'entity.product', 'refers'),
  edge('entity.checkout-session', 'entity.stock-reservation', 'reserves'),
  edge('entity.stock-reservation', 'entity.inventory', 'holds'),
  edge('entity.payment', 'entity.checkout-session', 'settles'),
  edge('entity.delivery', 'entity.payment', 'fulfills'),
  edge('integration.card-gateway', 'entity.payment', 'charges'),
];

const constraints: GraphEdge[] = [
  edge('rule.base-fee', 'entity.payment', 'applies-to'),
  edge('rule.urban-shipping', 'entity.checkout-session', 'applies-to'),
  edge('rule.national-shipping', 'entity.checkout-session', 'applies-to'),
  edge('rule.express-shipping', 'entity.checkout-session', 'applies-to'),
  edge('rule.free-shipping', 'rule.urban-shipping', 'waives'),
  edge('rule.free-shipping', 'rule.national-shipping', 'waives'),
  edge('rule.quantity', 'entity.checkout-line', 'limits'),
  edge('rule.reservation-ttl', 'entity.stock-reservation', 'expires'),
  edge('rule.payment-pending', 'rule.payment-approved', 'transitions-to'),
  edge('rule.payment-pending', 'rule.payment-declined', 'transitions-to'),
  edge('rule.payment-pending', 'rule.payment-voided', 'transitions-to'),
  edge('rule.payment-pending', 'rule.payment-error', 'transitions-to'),
  edge('rule.payment-approved', 'entity.delivery', 'creates'),
  edge('rule.no-card-data', 'integration.card-gateway', 'constrains'),
  edge('rule.catalog-cache', 'entity.product', 'caches'),
  edge('rule.image-variants', 'entity.product', 'renders'),
  edge('rule.existing-email', 'entity.customer', 'constrains'),
  edge('rule.reserve-before-charge', 'entity.stock-reservation', 'constrains'),
  edge('rule.single-settlement', 'entity.payment', 'constrains'),
  edge('rule.request-limit', 'entity.customer', 'constrains'),
];

const sequence: GraphEdge[] = [
  edge('feature.f1', 'feature.f2', 'precedes'),
  edge('feature.f2', 'feature.f3', 'precedes'),
  edge('feature.f3', 'feature.f4', 'precedes'),
  edge('feature.f3', 'feature.f5', 'precedes'),
  edge('feature.f4', 'feature.f5', 'precedes'),
  edge('feature.f5', 'feature.f6', 'precedes'),
  edge('feature.f6', 'feature.f7', 'precedes'),
  edge('feature.f7', 'feature.f8', 'precedes'),
  edge('feature.f8', 'feature.f9', 'precedes'),
];

export const checkoutKnowledgeGraph: KnowledgeGraph = {
  nodes: [...contexts, ...entities, ...rules, ...features, ...integrations],
  edges: [...structure, ...constraints, ...sequence],
};

export const knowledgeGraph = checkoutKnowledgeGraph;

function node(
  id: string,
  kind: GraphNode['kind'],
  label: string,
  attributes: GraphNode['attributes'] = {},
): GraphNode {
  return { id, kind, label, attributes };
}

function edge(from: string, to: string, relation: string): GraphEdge {
  return { from, to, relation };
}
