import { Suspense, lazy, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { authApi } from './auth.api';
import type { AuthPublicUser } from './auth.api';
import './AuthShowcase.css';

const SneakerStage3D = lazy(() => import('./SneakerStage3D'));

type AuthMode = 'login' | 'register' | 'forgot-password' | 'reset-password';

interface AuthShowcasePageProps {
  initialMode: AuthMode;
  initialToken?: string;
  authPromptMessage?: string | null;
  registeredUsersCount?: number;
  onLoginSuccess: (
    user: AuthPublicUser,
    token?: string,
    remember?: boolean,
  ) => void;
  onRegisterSuccess: () => void;
  onResetComplete: () => void;
  onBackToStore: () => void;
}

const extractResetToken = (raw: string): string => {
  try {
    if (raw.includes('token=')) {
      const url = new URL(raw);
      return url.searchParams.get('token') || raw;
    }
  } catch {
    return raw;
  }
  return raw;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthShowcasePage({
  initialMode,
  initialToken = '',
  authPromptMessage = null,
  registeredUsersCount = 0,
  onLoginSuccess,
  onRegisterSuccess,
  onResetComplete,
  onBackToStore,
}: AuthShowcasePageProps) {
  const { loginWithRedirect, isLoading: auth0Loading } = useAuth0();

  const [mode, setMode] = useState<AuthMode>(
    initialToken ? 'reset-password' : initialMode,
  );
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [resetToken, setResetToken] = useState(initialToken);
  const [devPreviewLink, setDevPreviewLink] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setServerError(null);
    setSuccessBanner(null);
    setFieldErrors({});
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setDevPreviewLink(null);
  };

  const hasMinLength = password.length >= 8;
  const hasMixedCase = /[A-Z]/.test(password) && /[a-z]/.test(password);
  const hasNumberOrSymbol = /[\d\W]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setSuccessBanner(null);

    const cleanEmail = email.trim().toLowerCase();
    const errors: Record<string, string> = {};
    if (!cleanEmail) {
      errors.email = 'El correo electrónico es obligatorio.';
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      errors.email = 'Ingresá un correo válido.';
    }
    if (!password) {
      errors.password = 'La contraseña es obligatoria.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await authApi.login(cleanEmail, password);
      onLoginSuccess(response.user, response.access_token, rememberMe);
    } catch (error: unknown) {
      setServerError(
        error instanceof Error ? error.message : 'Error al iniciar sesión.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setSuccessBanner(null);

    const cleanNombre = nombre.trim();
    const cleanEmail = email.trim().toLowerCase();
    const errors: Record<string, string> = {};

    if (!cleanNombre) {
      errors.nombre = 'El nombre es obligatorio.';
    } else if (cleanNombre.length < 2) {
      errors.nombre = 'El nombre debe tener al menos 2 caracteres.';
    }

    if (!cleanEmail) {
      errors.email = 'El correo electrónico es obligatorio.';
    } else if (!EMAIL_PATTERN.test(cleanEmail)) {
      errors.email = 'Ingresá un correo con formato válido.';
    }

    if (!password) {
      errors.password = 'La contraseña es obligatoria.';
    } else if (password.length < 8) {
      errors.password = 'La contraseña debe tener al menos 8 caracteres.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await authApi.register(cleanNombre, cleanEmail, password);
      onRegisterSuccess();
      setMode('login');
      setEmail(cleanEmail);
      setPassword('');
      setNombre('');
      setSuccessBanner(
        '¡Cuenta creada exitosamente! Ya podés entrar con tu email y contraseña.',
      );
    } catch (error: unknown) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'Error al registrar el usuario.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setSuccessBanner(null);
    setDevPreviewLink(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setFieldErrors({ email: 'El correo electrónico es obligatorio.' });
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setFieldErrors({ email: 'Ingresá un correo con formato válido.' });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await authApi.forgotPassword(cleanEmail);
      setSuccessBanner(
        response.message ||
          'Si el correo está registrado, enviamos un enlace para recuperar tu acceso.',
      );
      if (response.previewUrl) {
        setDevPreviewLink(response.previewUrl);
      } else if (response.token) {
        setDevPreviewLink(response.token);
      }
    } catch (error: unknown) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'Error al solicitar la recuperación.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    setSuccessBanner(null);

    const errors: Record<string, string> = {};
    if (!resetToken.trim()) {
      errors.token = 'El token de recuperación es obligatorio.';
    }
    if (!password) {
      errors.password = 'La nueva contraseña es obligatoria.';
    } else if (!hasMinLength || !hasMixedCase || !hasNumberOrSymbol) {
      errors.password =
        'Debe tener 8+ caracteres con mayúscula, minúscula y número o símbolo.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirmá la nueva contraseña.';
    } else if (!passwordsMatch) {
      errors.confirmPassword = 'Las contraseñas no coinciden.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await authApi.resetPassword(
        resetToken.trim(),
        password,
      );
      if (typeof window !== 'undefined') {
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }
      setResetToken('');
      setPassword('');
      setConfirmPassword('');
      onResetComplete();
      setMode('login');
      setSuccessBanner(
        response.message ||
          'Contraseña actualizada. Ya podés ingresar con tu nueva clave.',
      );
    } catch (error: unknown) {
      setServerError(
        error instanceof Error
          ? error.message
          : 'Error al actualizar la contraseña.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    void loginWithRedirect({
      authorizationParams: {
        connection: 'google-oauth2',
      },
    });
  };

  const isAuthTab = mode === 'login' || mode === 'register';
  const isTokenReset =
    mode === 'reset-password' ||
    (mode === 'forgot-password' && Boolean(resetToken));

  return (
    <div className="auth-split-shell">
      <section className="auth-left-panel" aria-label="Acceso de usuario">
        <div className="auth-back-row">
          <button
            type="button"
            className="auth-back-link"
            onClick={onBackToStore}
          >
            ← Volver a la tienda
          </button>
        </div>

        <div className="auth-left-inner">
          {isAuthTab ? (
            <div className="auth-segmented" role="tablist" aria-label="Modo de acceso">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-segmented__tab ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => switchMode('login')}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-segmented__tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => switchMode('register')}
              >
                Unirme
              </button>
            </div>
          ) : (
            <div>
              <button
                type="button"
                className="auth-back-link"
                onClick={() => {
                  setResetToken('');
                  switchMode('login');
                }}
              >
                ← Volver a Entrar
              </button>
            </div>
          )}

          <div className="auth-header">
            <h1 className="auth-title">
              {mode === 'login'
                ? '¡Qué bueno verte de vuelta!'
                : mode === 'register'
                  ? 'Sumate al equipo'
                  : isTokenReset
                    ? 'Nueva contraseña'
                    : 'Recuperar contraseña'}
            </h1>
            <p className="auth-subtitle">
              {mode === 'login'
                ? 'Entrá y seguí armando tu combo.'
                : mode === 'register'
                  ? 'Creá tu cuenta en un minuto y empezá a ahorrar.'
                  : isTokenReset
                    ? 'Elegí una nueva contraseña para restablecer tu cuenta.'
                    : 'Ingresá tu correo y te enviaremos un enlace de recuperación.'}
            </p>
          </div>

          {authPromptMessage && (
            <div className="auth-banner auth-banner--warn" role="alert">
              {authPromptMessage}
            </div>
          )}

          {registeredUsersCount > 0 && mode === 'login' && !successBanner && (
            <div className="auth-banner auth-banner--ok" role="status">
              {registeredUsersCount}{' '}
              {registeredUsersCount === 1
                ? 'cuenta creada en esta sesión.'
                : 'cuentas creadas en esta sesión.'}
            </div>
          )}

          {successBanner && (
            <div className="auth-banner auth-banner--ok" role="status">
              {successBanner}
            </div>
          )}

          {serverError && (
            <div className="auth-banner auth-banner--error" role="alert">
              {serverError}
            </div>
          )}

          {mode === 'login' && (
            <form
              className="auth-form"
              id="login-form-card"
              onSubmit={handleLoginSubmit}
              noValidate
            >
              <div className="auth-field">
                <label className="auth-label" htmlFor="login-input-email">
                  Email
                </label>
                <input
                  id="login-input-email"
                  type="email"
                  className={`auth-input ${fieldErrors.email ? 'is-error' : ''}`}
                  placeholder="nombre@correo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  disabled={submitting}
                  autoComplete="email"
                  required
                />
                {fieldErrors.email && (
                  <span className="auth-field-error">{fieldErrors.email}</span>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="login-input-password">
                  Contraseña
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="login-input-password"
                    type={showPassword ? 'text' : 'password'}
                    className={`auth-input auth-input--with-toggle ${
                      fieldErrors.password ? 'is-error' : ''
                    }`}
                    placeholder="Mínimo 8 caracteres"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    disabled={submitting}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-toggle-pw"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="auth-field-error">
                    {fieldErrors.password}
                  </span>
                )}
              </div>

              <div className="auth-options-row">
                <label className="auth-checkbox-label">
                  <input
                    type="checkbox"
                    className="auth-checkbox-native"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span className="auth-checkbox-box" aria-hidden="true">
                    {rememberMe ? '✓' : ''}
                  </span>
                  <span>Recordarme</span>
                </label>

                <button
                  type="button"
                  id="btn-login-forgot-password-link"
                  className="auth-forgot-btn"
                  onClick={() => switchMode('forgot-password')}
                >
                  Olvidé mi contraseña
                </button>
              </div>

              <button
                type="submit"
                id="btn-login-submit"
                className="auth-cta-btn"
                disabled={submitting}
              >
                {submitting ? 'Ingresando…' : 'Entrar →'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form
              className="auth-form"
              id="register-form-card"
              onSubmit={handleRegisterSubmit}
              noValidate
            >
              <div className="auth-field">
                <label className="auth-label" htmlFor="register-input-nombre">
                  Nombre
                </label>
                <input
                  id="register-input-nombre"
                  type="text"
                  className={`auth-input ${fieldErrors.nombre ? 'is-error' : ''}`}
                  placeholder="Tu nombre"
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value);
                    if (fieldErrors.nombre) {
                      setFieldErrors((prev) => ({ ...prev, nombre: '' }));
                    }
                  }}
                  disabled={submitting}
                  autoComplete="name"
                  required
                />
                {fieldErrors.nombre && (
                  <span className="auth-field-error">{fieldErrors.nombre}</span>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="register-input-email">
                  Email
                </label>
                <input
                  id="register-input-email"
                  type="email"
                  className={`auth-input ${fieldErrors.email ? 'is-error' : ''}`}
                  placeholder="nombre@correo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  disabled={submitting}
                  autoComplete="email"
                  required
                />
                {fieldErrors.email && (
                  <span className="auth-field-error">{fieldErrors.email}</span>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="register-input-password">
                  Contraseña
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="register-input-password"
                    type={showPassword ? 'text' : 'password'}
                    className={`auth-input auth-input--with-toggle ${
                      fieldErrors.password ? 'is-error' : ''
                    }`}
                    placeholder="Mínimo 8 caracteres"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    disabled={submitting}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-toggle-pw"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="auth-field-error">
                    {fieldErrors.password}
                  </span>
                )}
              </div>

              <button
                type="submit"
                id="btn-register-submit"
                className="auth-cta-btn"
                disabled={submitting}
              >
                {submitting ? 'Creando cuenta…' : 'Unirme →'}
              </button>
            </form>
          )}

          {!isAuthTab && !isTokenReset && (
            <form
              className="auth-form"
              id="forgot-password-card"
              onSubmit={handleForgotSubmit}
              noValidate
            >
              <div className="auth-field">
                <label className="auth-label" htmlFor="forgot-input-email">
                  Email
                </label>
                <input
                  id="forgot-input-email"
                  type="email"
                  className={`auth-input ${fieldErrors.email ? 'is-error' : ''}`}
                  placeholder="nombre@correo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }
                  }}
                  disabled={submitting}
                  autoComplete="email"
                  required
                />
                {fieldErrors.email && (
                  <span className="auth-field-error">{fieldErrors.email}</span>
                )}
              </div>

              {devPreviewLink && (
                <div className="auth-preview-box">
                  <span>Enlace de prueba detectado en entorno local:</span>
                  <button
                    type="button"
                    className="auth-preview-btn"
                    onClick={() => {
                      setResetToken(extractResetToken(devPreviewLink));
                      setMode('reset-password');
                      setSuccessBanner(null);
                    }}
                  >
                    Continuar con este token →
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="auth-cta-btn"
                disabled={submitting}
              >
                {submitting ? 'Enviando…' : 'Enviar enlace →'}
              </button>
            </form>
          )}

          {!isAuthTab && isTokenReset && (
            <form
              className="auth-form"
              id="reset-password-card"
              onSubmit={handleResetSubmit}
              noValidate
            >
              <div className="auth-field">
                <label className="auth-label" htmlFor="input-new-password">
                  Nueva contraseña
                </label>
                <div className="auth-input-wrap">
                  <input
                    id="input-new-password"
                    type={showPassword ? 'text' : 'password'}
                    className={`auth-input auth-input--with-toggle ${
                      fieldErrors.password ? 'is-error' : ''
                    }`}
                    placeholder="Mínimo 8 caracteres"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }
                    }}
                    disabled={submitting}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-toggle-pw"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="auth-field-error">
                    {fieldErrors.password}
                  </span>
                )}

                {password.length > 0 && (
                  <div className="auth-checklist">
                    <span className={hasMinLength ? 'is-ok' : ''}>
                      {hasMinLength ? '✓' : '○'} Mínimo 8 caracteres
                    </span>
                    <span className={hasMixedCase ? 'is-ok' : ''}>
                      {hasMixedCase ? '✓' : '○'} Letra mayúscula y minúscula
                    </span>
                    <span className={hasNumberOrSymbol ? 'is-ok' : ''}>
                      {hasNumberOrSymbol ? '✓' : '○'} Al menos un número o símbolo
                    </span>
                  </div>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="input-confirm-password">
                  Confirmar contraseña
                </label>
                <input
                  id="input-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  className={`auth-input ${
                    fieldErrors.confirmPassword ? 'is-error' : ''
                  }`}
                  placeholder="Repetí tu nueva contraseña"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        confirmPassword: '',
                      }));
                    }
                  }}
                  disabled={submitting}
                  autoComplete="new-password"
                  required
                />
                {fieldErrors.confirmPassword && (
                  <span className="auth-field-error">
                    {fieldErrors.confirmPassword}
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="auth-cta-btn"
                disabled={submitting}
              >
                {submitting ? 'Actualizando…' : 'Actualizar contraseña →'}
              </button>
            </form>
          )}

          {isAuthTab && (
            <>
              <div className="auth-divider">
                <span>O CONTINUÁ CON</span>
              </div>

              <button
                type="button"
                id="btn-login-google-direct"
                className="auth-google-pill"
                onClick={handleGoogleLogin}
                disabled={auth0Loading || submitting}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.36 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.36 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>Continuar con Google</span>
              </button>

              {mode === 'register' && (
                <p className="auth-legal">
                  Al crear tu cuenta aceptás los términos y la política de privacidad de SNEACKERS.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <aside className="auth-right-panel" aria-label="Exhibición 3D de calzado">
        <div className="auth-stage-top">
          <button
            type="button"
            className="auth-stage-brand"
            onClick={onBackToStore}
          >
            SNEACKERS<span className="auth-stage-brand-dot">.</span>
          </button>

          <div className="auth-stage-badge">
            <span className="auth-stage-badge__dot" aria-hidden="true" />
            <span>3D INTERACTIVO · MOVÉ EL CURSOR</span>
          </div>
        </div>

        <div className="auth-stage-center">
          <Suspense
            fallback={
              <div className="auth-stage-loader" role="status">
                <div className="auth-stage-spinner" aria-hidden="true" />
                <span>Cargando modelo 3D…</span>
              </div>
            }
          >
            <SneakerStage3D />
          </Suspense>
        </div>

        <div className="auth-stage-copy">
          <p className="auth-stage-eyebrow">
            RUNNING · FÚTBOL · BÁSQUET · TENIS · TRAINING
          </p>
          <h2 className="auth-stage-headline">
            Calzado deportivo de calidad, a un precio justo.
          </h2>
          <ul className="auth-stage-bullets">
            <li>Zapatillas, medias y cordones en un solo carrito</li>
            <li>15% off cuando armás el combo completo</li>
            <li>Cambios y devoluciones simples</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
