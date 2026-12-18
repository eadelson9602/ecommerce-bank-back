export interface CustomerSessionRepositoryPort {
  save(input: { tokenHash: string; customerId: string; expiresAt: Date }): Promise<void>;
  findCustomerId(tokenHash: string, now: Date): Promise<string | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
}
