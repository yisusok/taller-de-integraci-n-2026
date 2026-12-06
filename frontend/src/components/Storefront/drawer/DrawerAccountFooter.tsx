import type { StoreView, UserSession } from '../storefront.types';
import { HeartIcon, UserIcon } from './DisciplineIcons.tsx';

interface DrawerAccountFooterProps {
  activeUser: UserSession | null;
  favoritesCount: number;
  onOpenFavorites: () => void;
  onNavigate: (view: StoreView) => void;
  onOpenBackoffice: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export function DrawerAccountFooter({
  activeUser,
  favoritesCount,
  onOpenFavorites,
  onNavigate,
  onOpenBackoffice,
  onLogout,
  onClose,
}: DrawerAccountFooterProps) {
  const firstName = activeUser?.nombre.trim().split(/\s+/)[0] || '';

  return (
    <div className="sf-drawer-footer">
      <div className="sf-drawer-footer__actions">
        <button
          type="button"
          className="sf-drawer-btn sf-drawer-btn--secondary"
          onClick={() => {
            onOpenFavorites();
            onClose();
          }}
        >
          <HeartIcon />
          <span>Favoritos · {favoritesCount}</span>
        </button>

        {activeUser ? (
          <button
            type="button"
            className="sf-drawer-btn sf-drawer-btn--primary"
            onClick={() => {
              onNavigate('account');
              onClose();
            }}
          >
            <UserIcon />
            <span>{firstName || 'Mi cuenta'}</span>
          </button>
        ) : (
          <button
            type="button"
            className="sf-drawer-btn sf-drawer-btn--primary"
            onClick={() => {
              onNavigate('login');
              onClose();
            }}
          >
            <UserIcon />
            <span>Ingresar</span>
          </button>
        )}
      </div>

      {!activeUser ? (
        <p className="sf-drawer-footer__hint">
          ¿Primera vez?{' '}
          <button
            type="button"
            className="sf-drawer-footer__link"
            onClick={() => {
              onNavigate('register');
              onClose();
            }}
          >
            Crear cuenta
          </button>
        </p>
      ) : (
        <div className="sf-drawer-footer__session-links">
          {activeUser.rol === 'administrador' && (
            <button
              type="button"
              className="sf-drawer-footer__link sf-drawer-footer__link--accent"
              onClick={() => {
                onOpenBackoffice();
                onClose();
              }}
            >
              Panel administrativo
            </button>
          )}
          <button
            type="button"
            className="sf-drawer-footer__link"
            onClick={() => {
              onLogout();
              onClose();
            }}
          >
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
