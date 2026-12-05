import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';

export interface VerifiedAuth0Claims {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface JwtPayloadClaims {
  iss?: unknown;
  aud?: unknown;
  sub?: unknown;
  exp?: unknown;
  nbf?: unknown;
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
  picture?: unknown;
}

interface JwkEntry extends crypto.JsonWebKey {
  kid?: unknown;
  kty?: string;
  use?: unknown;
}

const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const JWKS_REFRESH_COOLDOWN_MS = 60 * 1000;
const CLOCK_SKEW_SECONDS = 60;

@Injectable()
export class Auth0TokenVerifierService {
  private jwksKeys = new Map<string, crypto.KeyObject>();
  private jwksFetchedAt = 0;

  /**
   * Verifica la firma RS256 y los claims OIDC de un ID Token emitido por Auth0.
   */
  async verifyIdToken(idToken: string): Promise<VerifiedAuth0Claims> {
    const domain = this.resolveDomain();
    const audiences = this.resolveAudiences();
    if (!domain || audiences.length === 0) {
      throw new ServiceUnavailableException(
        'La autenticación externa con Auth0 no está configurada en el servidor.',
      );
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Token de Auth0 con formato inválido.');
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    const header = this.decodeSegment<JwtHeader>(headerB64);
    const payload = this.decodeSegment<JwtPayloadClaims>(payloadB64);

    if (
      header.alg !== 'RS256' ||
      typeof header.kid !== 'string' ||
      !header.kid.trim()
    ) {
      throw new UnauthorizedException('Cabecera de token Auth0 no compatible.');
    }

    const publicKey = await this.getSigningKey(domain, header.kid);
    const signatureValid = crypto.verify(
      'RSA-SHA256',
      Buffer.from(`${headerB64}.${payloadB64}`),
      publicKey,
      Buffer.from(signatureB64, 'base64url'),
    );

    if (!signatureValid) {
      throw new UnauthorizedException('Firma del token Auth0 inválida.');
    }

    this.validateClaims(payload, domain, audiences);

    return {
      sub: (payload.sub as string).trim(),
      email: (payload.email as string).trim().toLowerCase(),
      name:
        typeof payload.name === 'string' && payload.name.trim()
          ? payload.name.trim()
          : undefined,
      picture:
        typeof payload.picture === 'string' && payload.picture.trim()
          ? payload.picture.trim()
          : undefined,
    };
  }

  private resolveDomain(): string | null {
    const raw = process.env.AUTH0_DOMAIN || process.env.VITE_AUTH0_DOMAIN || '';
    const normalized = raw
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/\/+$/, '');
    if (!normalized || normalized.includes('placeholder')) {
      return null;
    }
    return normalized;
  }

  private resolveAudiences(): string[] {
    const candidates = [
      process.env.AUTH0_CLIENT_ID,
      process.env.VITE_AUTH0_CLIENT_ID,
      process.env.AUTH0_AUDIENCE,
      process.env.VITE_AUTH0_AUDIENCE,
    ];

    return candidates
      .map((val) => val?.trim() || '')
      .filter((val) => val.length > 0 && !val.includes('placeholder'));
  }

  private decodeSegment<T>(segment: string): T {
    try {
      const json = Buffer.from(segment, 'base64url').toString('utf8');
      const parsed: unknown = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') {
        throw new UnauthorizedException('Token de Auth0 malformado.');
      }
      return parsed as T;
    } catch {
      throw new UnauthorizedException('Token de Auth0 malformado.');
    }
  }

  private async getSigningKey(
    domain: string,
    kid: string,
  ): Promise<crypto.KeyObject> {
    const now = Date.now();
    const cacheFresh = now - this.jwksFetchedAt < JWKS_CACHE_TTL_MS;
    const cachedKey = cacheFresh ? this.jwksKeys.get(kid) : undefined;
    if (cachedKey) {
      return cachedKey;
    }

    const canRefresh = now - this.jwksFetchedAt >= JWKS_REFRESH_COOLDOWN_MS;
    if (!cacheFresh || canRefresh || this.jwksKeys.size === 0) {
      await this.refreshJwks(domain);
    }

    const key = this.jwksKeys.get(kid);
    if (!key) {
      throw new UnauthorizedException(
        'No se encontró la clave pública de Auth0 para verificar el token.',
      );
    }
    return key;
  }

  private async refreshJwks(domain: string): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`https://${domain}/.well-known/jwks.json`, {
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo contactar a Auth0 para verificar la sesión.',
      );
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Error al obtener las claves públicas de Auth0.',
      );
    }

    const body = (await response.json()) as { keys?: JwkEntry[] };
    if (!Array.isArray(body.keys)) {
      throw new UnauthorizedException('JWKS de Auth0 inválido.');
    }

    const nextKeys = new Map<string, crypto.KeyObject>();
    for (const entry of body.keys) {
      if (
        typeof entry.kid === 'string' &&
        entry.kty === 'RSA' &&
        (entry.use === undefined || entry.use === 'sig')
      ) {
        try {
          nextKeys.set(
            entry.kid,
            crypto.createPublicKey({ key: entry, format: 'jwk' }),
          );
        } catch {
          // Ignorar claves individuales con formato no soportado
        }
      }
    }

    this.jwksKeys = nextKeys;
    this.jwksFetchedAt = Date.now();
  }

  private validateClaims(
    payload: JwtPayloadClaims,
    domain: string,
    audiences: string[],
  ): void {
    const expectedIssuer = `https://${domain}/`;
    if (payload.iss !== expectedIssuer) {
      throw new UnauthorizedException('Emisor del token Auth0 inválido.');
    }

    const tokenAudiences = Array.isArray(payload.aud)
      ? payload.aud
      : [payload.aud];
    const hasMatchingAudience = tokenAudiences.some(
      (aud) => typeof aud === 'string' && audiences.includes(aud),
    );
    if (!hasMatchingAudience) {
      throw new UnauthorizedException('Audiencia del token Auth0 inválida.');
    }

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSeconds - CLOCK_SKEW_SECONDS
    ) {
      throw new UnauthorizedException('El token de Auth0 ha expirado.');
    }

    if (
      typeof payload.nbf === 'number' &&
      payload.nbf > nowSeconds + CLOCK_SKEW_SECONDS
    ) {
      throw new UnauthorizedException('El token de Auth0 aún no es válido.');
    }

    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
      throw new UnauthorizedException(
        'El token de Auth0 no contiene identificador de usuario.',
      );
    }

    if (typeof payload.email !== 'string' || !payload.email.trim()) {
      throw new UnauthorizedException(
        'El token de Auth0 no incluye un correo electrónico.',
      );
    }

    if (payload.email_verified !== true) {
      throw new UnauthorizedException(
        'El correo de la cuenta externa no está verificado.',
      );
    }
  }
}
