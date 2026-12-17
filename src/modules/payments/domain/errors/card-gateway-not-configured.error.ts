export class CardGatewayNotConfiguredError extends Error {
  readonly code = 'GATEWAY_NOT_CONFIGURED' as const;

  constructor() {
    super('La pasarela de tarjeta no está configurada');
  }
}
