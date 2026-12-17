import { describe, expect, it } from '@jest/globals';

import { CardGatewayNotConfiguredError } from '../../domain/errors/card-gateway-not-configured.error.js';
import type { CardCharge } from '../../domain/models/gateway-transaction.model.js';
import { SandboxCardGateway } from './sandbox-card-gateway.js';

describe('SandboxCardGateway', () => {
  const gateway = new SandboxCardGateway();
  const charge: CardCharge = {
    reference: 'ref-1',
    amountInCents: 1000,
    currency: 'COP',
    customerEmail: 'ada@example.com',
    cardToken: 'tok_test',
    acceptanceToken: 'acc_test',
    installments: 1,
  };

  it('rechaza tokenización, cobro y consulta mientras no haya llaves', async () => {
    await expect(gateway.getAcceptanceToken()).rejects.toBeInstanceOf(
      CardGatewayNotConfiguredError,
    );
    await expect(gateway.createCharge(charge)).rejects.toBeInstanceOf(
      CardGatewayNotConfiguredError,
    );
    await expect(gateway.findTransaction('tx-1')).rejects.toBeInstanceOf(
      CardGatewayNotConfiguredError,
    );
  });
});
