import { describe, expect, it } from '@jest/globals';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ChargeCheckoutDto } from './charge-checkout.dto.js';

describe('ChargeCheckoutDto', () => {
  it('rechaza un campo que no pertenece al cobro', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        {
          cardToken: 'tok_test',
          acceptanceToken: 'acc_test',
          pan: '4242424242424242',
        },
        { type: 'body', metatype: ChargeCheckoutDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
