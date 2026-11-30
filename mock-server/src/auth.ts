import { randomBytes } from 'node:crypto';

interface IssuedToken {
  code: string;
  expiresAt: number;
}

/**
 * Opaque bearer tokens scoped to one tracking code. A token issued for JT-1001 is rejected
 * for JT-1002, and every token stops working after the configured TTL.
 */
export class TokenRegistry {
  private tokens = new Map<string, IssuedToken>();

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number,
  ) {}

  issue(code: string): { token: string; expiresAt: number } {
    this.pruneExpired();
    const token = randomBytes(24).toString('base64url');
    const expiresAt = this.now() + this.ttlMs;
    this.tokens.set(token, { code: code.toUpperCase(), expiresAt });
    return { token, expiresAt };
  }

  isValid(authorizationHeader: string | undefined, code: string): boolean {
    const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader ?? '');
    if (!match) return false;
    const issued = this.tokens.get(match[1]!);
    return !!issued && issued.code === code.toUpperCase() && issued.expiresAt > this.now();
  }

  revokeAll(): void {
    this.tokens.clear();
  }

  private pruneExpired(): void {
    const now = this.now();
    for (const [token, issued] of this.tokens) {
      if (issued.expiresAt <= now) this.tokens.delete(token);
    }
  }
}
