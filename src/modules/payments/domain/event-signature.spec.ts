import { describe, expect, it } from '@jest/globals';
import { cardEventChecksum, readCardEvent } from './event-signature.js';

describe('readCardEvent', () => {
  it('rechaza un cuerpo vacío, un estado ajeno y una ruta que no es texto', () => {
    expect(readCardEvent(null, 'secret')).toBe('INVALID');
    expect(readCardEvent({ signature: { properties: 'no', checksum: '' } }, '')).toBe('INVALID');

    const checksum = cardEventChecksum(['', ''], '1', 'secret');
    expect(
      readCardEvent(
        {
          event: 1,
          timestamp: true,
          data: { transaction: { reference: 'ref-1', status: 'OTRO' } },
          signature: { properties: ['transaction.missing', 'no.es.objeto'], checksum },
        },
        'secret',
      ),
    ).toBe('INVALID');

    const approved = cardEventChecksum(['ref-1', 'APPROVED'], '9', 'secret');
    expect(
      readCardEvent(
        {
          event: 'transaction.updated',
          timestamp: 9,
          data: { transaction: { reference: 'ref-1', status: 'APPROVED' } },
          signature: {
            properties: ['transaction.reference', 'transaction.status'],
            checksum: approved,
          },
        },
        'secret',
      ),
    ).toEqual({ event: 'transaction.updated', reference: 'ref-1', status: 'APPROVED' });

    const staleSeconds = '1700000000';
    const staleSig = cardEventChecksum(['ref-1', 'APPROVED'], staleSeconds, 'secret');
    expect(
      readCardEvent(
        {
          event: 'transaction.updated',
          timestamp: Number(staleSeconds),
          data: { transaction: { reference: 'ref-1', status: 'APPROVED' } },
          signature: {
            properties: ['transaction.reference', 'transaction.status'],
            checksum: staleSig,
          },
        },
        'secret',
        { nowMs: 1_700_200_000_000, maxSkewMs: 60_000 },
      ),
    ).toBe('INVALID');
  });
});
