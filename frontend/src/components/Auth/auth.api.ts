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

export const resolveApiBase = (): string => {
  const raw =
    (import.meta.env.VITE_API_URL as string | undefined)?.trim() ||
    'http://localhost:3000/api';
  const base = raw.replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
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

export const clearStoredSession = (): void => {
  if (typeof window === 'undefined') {
    return;
  }
  localStorage.removeItem('local_user');
  localStorage.removeItem('access_token');
  sessionStorage.removeItem('local_user');
  sessionStorage.removeItem('access_token');
};

export const authApi = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await fetch(`${resolveApiBase()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await parseResponseJson(response);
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
    const response = await fetch(`${resolveApiBase()}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, email, password }),
    });
    const data = await parseResponseJson(response);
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
    const response = await fetch(`${resolveApiBase()}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await parseResponseJson(response);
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
    const response = await fetch(`${resolveApiBase()}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await parseResponseJson(response);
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
    email: string;
    nombre: string;
    avatar?: string | null;
    providerId?: string | null;
  }): Promise<{ user: AuthPublicUser; access_token: string }> {
    const response = await fetch(`${resolveApiBase()}/auth/sync-oauth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await parseResponseJson(response);
    if (!response.ok) {
      throw new Error(
        extractErrorMessage(data, 'Error al sincronizar la sesión con el servidor.'),
      );
    }
    return data as { user: AuthPublicUser; access_token: string };
  },
};
