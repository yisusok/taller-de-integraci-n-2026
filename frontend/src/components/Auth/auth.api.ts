import { API_BASE_URL } from '../Stock/api';

export interface AuthPublicUser {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  avatar?: string | null;
}

export interface LoginResponse {
  user: AuthPublicUser;
  access_token: string;
  message?: string;
}

export interface ForgotPasswordResponse {
  message?: string;
  previewUrl?: string;
  token?: string;
}

export const isAuth0Configured = (): boolean => {
  const domain = (import.meta.env.VITE_AUTH0_DOMAIN as string | undefined)?.trim() || '';
  const clientId = (import.meta.env.VITE_AUTH0_CLIENT_ID as string | undefined)?.trim() || '';
  return (
    Boolean(domain) &&
    Boolean(clientId) &&
    !domain.includes('tu-tenant') &&
    !domain.includes('placeholder') &&
    !clientId.includes('tu_client_id') &&
    !clientId.includes('placeholder')
  );
};

const isJwtExpired = (token: string): boolean => {
  const parts = token.split('.');
  if (parts.length < 2) {
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return false;
  }
};

export const clearStoredSession = (): void => {
  if (typeof window === 'undefined') {
    return;
  }
  localStorage.removeItem('local_user');
  localStorage.removeItem('access_token');
  sessionStorage.removeItem('local_user');
  sessionStorage.removeItem('access_token');
};

export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  const token =
    localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
  if (!token) {
    return null;
  }
  if (isJwtExpired(token)) {
    clearStoredSession();
    return null;
  }
  return token;
};

const postAuth = async (path: string, body: unknown): Promise<{ response: Response; data: unknown }> => {
  const response = await fetch(`${API_BASE_URL}/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await parseResponseJson(response);
  return { response, data };
};

const extractErrorMessage = (
  payload: unknown,
  fallback: string,
): string => {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const raw = (payload as { message?: unknown }).message;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.join('. ');
    }
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw;
    }
  }
  return fallback;
};

const parseResponseJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

export const readStoredSession = (): AuthPublicUser | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  const rawToken =
    localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
  if (rawToken && isJwtExpired(rawToken)) {
    clearStoredSession();
    return null;
  }
  const raw =
    localStorage.getItem('local_user') || sessionStorage.getItem('local_user');
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as AuthPublicUser;
  } catch {
    return null;
  }
};

export const persistSession = (
  user: AuthPublicUser,
  token?: string,
  remember = true,
): void => {
  if (typeof window === 'undefined') {
    return;
  }
  const target = remember ? localStorage : sessionStorage;
  const secondary = remember ? sessionStorage : localStorage;

  secondary.removeItem('local_user');
  secondary.removeItem('access_token');

  target.setItem('local_user', JSON.stringify(user));
  if (token) {
    target.setItem('access_token', token);
  }
};

export const authApi = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const { response, data } = await postAuth('login', { email, password });
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          'Demasiados intentos fallidos. Por favor espera unos minutos.',
        );
      }
      throw new Error(extractErrorMessage(data, 'Credenciales incorrectas.'));
    }
    return data as LoginResponse;
  },

  async register(
    nombre: string,
    email: string,
    password: string,
  ): Promise<AuthPublicUser> {
    const { response, data } = await postAuth('register', { nombre, email, password });
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          'Demasiados intentos de registro. Espera unos minutos e intenta nuevamente.',
        );
      }
      if (response.status === 409) {
        throw new Error(
          extractErrorMessage(
            data,
            'El correo electrónico ya se encuentra registrado.',
          ),
        );
      }
      throw new Error(
        extractErrorMessage(data, 'No se pudo completar el registro.'),
      );
    }
    return data as AuthPublicUser;
  },

  async forgotPassword(email: string): Promise<ForgotPasswordResponse> {
    const { response, data } = await postAuth('forgot-password', { email });
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          'Has superado el límite de solicitudes. Espera 15 minutos antes de intentar nuevamente.',
        );
      }
      throw new Error(
        extractErrorMessage(
          data,
          'Error al solicitar el enlace de recuperación.',
        ),
      );
    }
    return (data as ForgotPasswordResponse) ?? {};
  },

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ message?: string }> {
    const { response, data } = await postAuth('reset-password', { token, newPassword });
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          'Has superado el límite de intentos de actualización. Espera unos minutos.',
        );
      }
      throw new Error(
        extractErrorMessage(data, 'Error al actualizar la contraseña.'),
      );
    }
    return (data as { message?: string }) ?? {};
  },

  async syncOauth(payload: {
    idToken: string;
    email?: string;
    nombre?: string;
    avatar?: string | null;
    providerId?: string | null;
  }): Promise<{ user: AuthPublicUser; access_token: string }> {
    const { response, data } = await postAuth('sync-oauth', payload);
    if (!response.ok) {
      throw new Error(
        extractErrorMessage(data, 'Error al sincronizar la sesión con el servidor.'),
      );
    }
    return data as { user: AuthPublicUser; access_token: string };
  },
};
