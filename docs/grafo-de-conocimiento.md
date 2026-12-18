# Grafo de conocimiento

Generado por `npm run knowledge:sync` desde cada fragmento `*.graph.ts`. No editar a mano.

Fuentes:

- `src/knowledge/checkout-knowledge.graph.ts`

```mermaid
flowchart LR
  context_catalog["Catálogo"]
  context_checkout["Checkout"]
  context_identity["Identidad"]
  context_payments["Pagos"]
  context_deliveries["Entregas"]
  entity_product["Producto"]
  entity_inventory["Inventario"]
  entity_customer["Cliente"]
  entity_checkout_session["Sesión de checkout"]
  entity_checkout_line["Línea de checkout"]
  entity_stock_reservation["Reserva de stock"]
  entity_payment["Pago"]
  entity_delivery["Entrega"]
  rule_base_fee["Tarifa base"]
  rule_urban_shipping["Envío urbano"]
  rule_national_shipping["Envío nacional"]
  rule_express_shipping["Envío express"]
  rule_free_shipping["Envío gratis"]
  rule_quantity["Cantidad por línea"]
  rule_reservation_ttl["Vigencia de la reserva"]
  rule_payment_pending["Pago pendiente"]
  rule_payment_approved["Pago aprobado"]
  rule_payment_declined["Pago rechazado"]
  rule_payment_voided["Pago anulado"]
  rule_payment_error["Pago con error"]
  rule_no_card_data["Sin datos de tarjeta"]
  rule_catalog_cache["Caché del catálogo"]
  rule_image_variants["Variantes de imagen"]
  rule_existing_email["Correo ya registrado"]
  rule_reserve_before_charge["Reserva antes del cobro"]
  rule_single_settlement["Cierre único del pago"]
  rule_request_limit["Límite de peticiones"]
  feature_f1["F1 Fundación"]
  feature_f2["F2 Catálogo"]
  feature_f3["F3 Carrito y sesión"]
  feature_f4["F4 Identidad"]
  feature_f5["F5 Entrega, tarjeta y resumen"]
  feature_f6["F6 Reserva y cobro"]
  feature_f7["F7 Cierre del pago"]
  feature_f8["F8 Cobertura OWASP"]
  feature_f9["F9 Calidad y despliegue"]
  integration_card_gateway["Pasarela de tarjeta"]
  context_catalog -->|contains| entity_product
  context_catalog -->|contains| entity_inventory
  context_checkout -->|contains| entity_checkout_session
  context_checkout -->|contains| entity_checkout_line
  context_checkout -->|contains| entity_stock_reservation
  context_identity -->|contains| entity_customer
  context_payments -->|contains| entity_payment
  context_deliveries -->|contains| entity_delivery
  entity_product -->|tracks| entity_inventory
  entity_customer -->|places| entity_checkout_session
  entity_checkout_session -->|contains| entity_checkout_line
  entity_checkout_line -->|refers| entity_product
  entity_checkout_session -->|reserves| entity_stock_reservation
  entity_stock_reservation -->|holds| entity_inventory
  entity_payment -->|settles| entity_checkout_session
  entity_delivery -->|fulfills| entity_payment
  integration_card_gateway -->|charges| entity_payment
  rule_base_fee -->|applies-to| entity_payment
  rule_urban_shipping -->|applies-to| entity_checkout_session
  rule_national_shipping -->|applies-to| entity_checkout_session
  rule_express_shipping -->|applies-to| entity_checkout_session
  rule_free_shipping -->|waives| rule_urban_shipping
  rule_free_shipping -->|waives| rule_national_shipping
  rule_quantity -->|limits| entity_checkout_line
  rule_reservation_ttl -->|expires| entity_stock_reservation
  rule_payment_pending -->|transitions-to| rule_payment_approved
  rule_payment_pending -->|transitions-to| rule_payment_declined
  rule_payment_pending -->|transitions-to| rule_payment_voided
  rule_payment_pending -->|transitions-to| rule_payment_error
  rule_payment_approved -->|creates| entity_delivery
  rule_no_card_data -->|constrains| integration_card_gateway
  rule_catalog_cache -->|caches| entity_product
  rule_image_variants -->|renders| entity_product
  rule_existing_email -->|constrains| entity_customer
  rule_reserve_before_charge -->|constrains| entity_stock_reservation
  rule_single_settlement -->|constrains| entity_payment
  rule_request_limit -->|constrains| entity_customer
  feature_f1 -->|precedes| feature_f2
  feature_f2 -->|precedes| feature_f3
  feature_f3 -->|precedes| feature_f4
  feature_f3 -->|precedes| feature_f5
  feature_f4 -->|precedes| feature_f5
  feature_f5 -->|precedes| feature_f6
  feature_f6 -->|precedes| feature_f7
  feature_f7 -->|precedes| feature_f8
  feature_f8 -->|precedes| feature_f9
```
