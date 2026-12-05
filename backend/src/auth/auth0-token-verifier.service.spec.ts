import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { Auth0TokenVerifierService } from './auth0-token-verifier.service';

describe('Auth0TokenVerifierService', () => {
  const DOMAIN = 'tenant-test.us.auth0.com';
  const CLIENT_ID = 'client-id-123';
  const KID = 'test-key-1';

  const ENV_KEYS = [
    'AUTH0_DOMAIN',
    'VITE_AUTH0_DOMAIN',
    'AUTH0_CLIENT_ID',
    'VITE_AUTH0_CLIENT_ID',
    'AUTH0_AUDIENCE',
    'VITE_AUTH0_AUDIENCE',
  ] as const;

  let publicJwk: Record<string, unknown>;
  let privateKey: crypto.KeyObject;
  let fetchSpy: jest.SpyInstance;
  let savedEnv: Record<string, string | undefined>;

  const buildSignedJwt = (
    payload: Record<string, unknown>,
    headerOverrides: Record<string, unknown> = {},
    signingKey: crypto.KeyObject = privateKey,
  ) => {
    const header = {
      alg: 'RS256',
      typ: 'JWT',
      kid: KID,
      ...headerOverrides,
    };
    const headerB64 = Buffer.from(JSON.stringify(header)).toString('base64url');
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString(
      'base64url',
    );
    const signature = crypto
      .sign('RSA-SHA256', Buffer.from(`${headerB64}.${payloadB64}`), signingKey)
      .toString('base64url');
    return `${headerB64}.${payloadB64}.${signature}`;
  };

  const makeService = (env: Record<string, string | undefined>) => {
    for (const key of ENV_KEYS) {
      if (env[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = env[key];
      }
    }
    return new Auth0TokenVerifierService();
  };

  beforeAll(() => {
    const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    privateKey = pair.privateKey;
    publicJwk = pair.publicKey.export({ format: 'jwk' });
  });

  beforeEach(() => {
    savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
    fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () =>
        Promise.resolve({
          keys: [{ ...publicJwk, kid: KID, kty: 'RSA', use: 'sig' }],
        }),
    } as unknown as Response);
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
    fetchSpy.mockRestore();
  });

  it('valida firma RS256, claims y retorna identidad verificada', async () => {
    const verifier = makeService({
      AUTH0_DOMAIN: DOMAIN,
      VITE_AUTH0_CLIENT_ID: CLIENT_ID,
    });

    const token = buildSignedJwt({
      iss: `https://${DOMAIN}/`,
      aud: CLIENT_ID,
      sub: 'google-oauth2|98765',
      email: 'Usuario@Ejemplo.com',
      email_verified: true,
      name: 'Usuario Verificado',
      picture: 'https://cdn.example.com/avatar.png',
      exp: Math.floor(Date.now() / 1000) + 300,
    });

    const claims = await verifier.verifyIdToken(token);

    expect(claims).toEqual({
      sub: 'google-oauth2|98765',
      email: 'usuario@ejemplo.com',
      name: 'Usuario Verificado',
      picture: 'https://cdn.example.com/avatar.png',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(calledUrl).toBe(`https://${DOMAIN}/.well-known/jwks.json`);
    expect(calledInit.signal).toBeInstanceOf(AbortSignal);
  });

  it('falla cerrado si Auth0 no está configurado en el servidor', async () => {
    const verifier = makeService({});

    await expect(verifier.verifyIdToken('a.b.c')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('rechaza tokens con firma adulterada o firmados con otra clave', async () => {
    const otherPair = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });
    const verifier = makeService({
      AUTH0_DOMAIN: DOMAIN,
      VITE_AUTH0_CLIENT_ID: CLIENT_ID,
    });

    const forged = buildSignedJwt(
      {
        iss: `https://${DOMAIN}/`,
        aud: CLIENT_ID,
        sub: 'google-oauth2|attacker',
        email: 'admin@empresa.com',
        email_verified: true,
        exp: Math.floor(Date.now() / 1000) + 300,
      },
      {},
      otherPair.privateKey,
    );

    await expect(verifier.verifyIdToken(forged)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza tokens con audiencia inválida, expirados o sin email verificado', async () => {
    const verifier = makeService({
      AUTH0_DOMAIN: DOMAIN,
      VITE_AUTH0_CLIENT_ID: CLIENT_ID,
    });
    const now = Math.floor(Date.now() / 1000);

    const wrongAud = buildSignedJwt({
      iss: `https://${DOMAIN}/`,
      aud: 'other-client',
      sub: 'google-oauth2|1',
      email: 'user@example.com',
      email_verified: true,
      exp: now + 300,
    });
    await expect(verifier.verifyIdToken(wrongAud)).rejects.toThrow(
      UnauthorizedException,
    );

    const expired = buildSignedJwt({
      iss: `https://${DOMAIN}/`,
      aud: CLIENT_ID,
      sub: 'google-oauth2|1',
      email: 'user@example.com',
      email_verified: true,
      exp: now - 300,
    });
    await expect(verifier.verifyIdToken(expired)).rejects.toThrow(
      UnauthorizedException,
    );

    const unverifiedEmail = buildSignedJwt({
      iss: `https://${DOMAIN}/`,
      aud: CLIENT_ID,
      sub: 'google-oauth2|1',
      email: 'user@example.com',
      email_verified: false,
      exp: now + 300,
    });
    await expect(verifier.verifyIdToken(unverifiedEmail)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
