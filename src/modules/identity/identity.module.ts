import { Module } from '@nestjs/common';
import { CurrentCustomerUseCase } from './application/use-cases/current-customer.use-case.js';
import { FindCustomerByEmailUseCase } from './application/use-cases/find-customer-by-email.use-case.js';
import { LoginCustomerUseCase } from './application/use-cases/login-customer.use-case.js';
import { LogoutCustomerUseCase } from './application/use-cases/logout-customer.use-case.js';
import { OpenCustomerSessionUseCase } from './application/use-cases/open-customer-session.use-case.js';
import { RegisterCustomerUseCase } from './application/use-cases/register-customer.use-case.js';
import {
  CUSTOMER_REPOSITORY,
  CUSTOMER_SESSION_REPOSITORY,
  PASSWORD_HASHER,
} from './domain/identity.tokens.js';
import { BcryptPasswordHasher } from './infrastructure/adapters/bcrypt-password-hasher.js';
import { PrismaCustomerRepository } from './infrastructure/adapters/prisma-customer.repository.js';
import { AuthController } from './presentation/http/auth.controller.js';

@Module({
  controllers: [AuthController],
  providers: [
    PrismaCustomerRepository,
    BcryptPasswordHasher,
    FindCustomerByEmailUseCase,
    OpenCustomerSessionUseCase,
    RegisterCustomerUseCase,
    LoginCustomerUseCase,
    LogoutCustomerUseCase,
    CurrentCustomerUseCase,
    { provide: CUSTOMER_REPOSITORY, useExisting: PrismaCustomerRepository },
    { provide: CUSTOMER_SESSION_REPOSITORY, useExisting: PrismaCustomerRepository },
    { provide: PASSWORD_HASHER, useExisting: BcryptPasswordHasher },
  ],
  exports: [
    FindCustomerByEmailUseCase,
    CurrentCustomerUseCase,
    CUSTOMER_REPOSITORY,
    CUSTOMER_SESSION_REPOSITORY,
  ],
})
export class IdentityModule {}
