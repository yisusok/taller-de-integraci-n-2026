import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { Categoria, Producto } from '../../Catalog/api';
import type { StoreView, UserSession } from '../storefront.types';
import {
  buildDisciplineItems,
  getActiveComboPromoBadge,
} from './drawerData.ts';
import { CloseIcon } from './DisciplineIcons.tsx';
import { DrawerNavLink } from './DrawerNavLink.tsx';
import { DisciplineTile } from './DisciplineTile.tsx';
import { CategoryChip } from './CategoryChip.tsx';
import { DrawerAccountFooter } from './DrawerAccountFooter.tsx';

export interface CatalogDrawerProps {
  open: boolean;
  onClose: () => void;
  activeUser: UserSession | null;
  categories?: Categoria[];
  products?: Producto[];
  favoritesCount: number;
  onSelectCategory?: (categoryId: string) => void;
  onSelectDiscipline: (tag: string, label: string) => void;
  onOpenCatalog: () => void;
  onOpenCombos: () => void;
  onOpenFavorites: () => void;
  onNavigate: (view: StoreView) => void;
  onOpenBackoffice: () => void;
  onLogout: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const getFocusableElements = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      window.getComputedStyle(el).display !== 'none',
  );

export function CatalogDrawer({
  open,
  onClose,
  activeUser,
  categories = [],
  products = [],
  favoritesCount,
  onSelectCategory,
  onSelectDiscipline,
  onOpenCatalog,
  onOpenCombos,
  onOpenFavorites,
  onNavigate,
  onOpenBackoffice,
  onLogout,
}: CatalogDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && drawerRef.current) {
        const focusables = getFocusableElements(drawerRef.current);
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const currentIndex = focusables.indexOf(
          document.activeElement as HTMLElement,
        );

        if (event.shiftKey) {
          if (currentIndex <= 0) {
            event.preventDefault();
            last.focus();
          }
        } else if (currentIndex === -1 || currentIndex >= focusables.length - 1) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      returnFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const disciplines = buildDisciplineItems(products);
  const promoBadge = getActiveComboPromoBadge(products);
  const staggerStyle = (index: number): CSSProperties =>
    ({ '--sf-stagger': index } as CSSProperties);

  return (
    <div
      className="sf-drawer-backdrop sf-drawer-backdrop--animated"
      onClick={onClose}
      role="presentation"
    >
      <aside
        ref={drawerRef}
        className="sf-drawer sf-drawer--left sf-catalog-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sf-catalog-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sf-catalog-drawer__head">
          <div className="sf-catalog-drawer__brand">
            <p className="sf-catalog-drawer__eyebrow">SNEACKERS</p>
            <h2
              id="sf-catalog-drawer-title"
              className="sf-catalog-drawer__title"
            >
              CATÁLOGO
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="sf-catalog-drawer__close"
            onClick={onClose}
            aria-label="Cerrar menú"
          >
            <CloseIcon className="sf-catalog-drawer__close-icon" />
          </button>
        </header>

        <div className="sf-catalog-drawer__scroll">
          <nav
            className="sf-catalog-drawer__section sf-drawer-stagger"
            style={staggerStyle(0)}
            aria-label="Secciones principales"
          >
            <DrawerNavLink
              label="VER TODO"
              accent
              onClick={() => {
                onOpenCatalog();
                onClose();
              }}
            />
            <DrawerNavLink
              label="INICIO"
              onClick={() => {
                onNavigate('home');
                onClose();
              }}
            />
            <DrawerNavLink
              label="COMBOS Y PROMOCIONES"
              badge={promoBadge}
              onClick={() => {
                onOpenCombos();
                onClose();
              }}
            />
          </nav>

          <section
            className="sf-catalog-drawer__section sf-drawer-stagger"
            style={staggerStyle(1)}
            aria-labelledby="sf-drawer-disciplines-heading"
          >
            <div className="sf-catalog-drawer__section-head">
              <h3
                id="sf-drawer-disciplines-heading"
                className="sf-catalog-drawer__section-title"
              >
                DISCIPLINAS
              </h3>
              <button
                type="button"
                className="sf-catalog-drawer__section-link"
                onClick={() => {
                  onNavigate('sports');
                  onClose();
                }}
              >
                Ver todas
              </button>
            </div>
            <div className="sf-disciplines-tile-grid">
              {disciplines.map((disc) => (
                <DisciplineTile
                  key={disc.id}
                  discipline={disc}
                  onSelect={(tag, label) => {
                    onSelectDiscipline(tag, label);
                    onClose();
                  }}
                />
              ))}
            </div>
          </section>

          {categories.length > 0 && onSelectCategory && (
            <section
              className="sf-catalog-drawer__section sf-drawer-stagger"
              style={staggerStyle(2)}
              aria-labelledby="sf-drawer-categories-heading"
            >
              <div className="sf-catalog-drawer__section-head">
                <h3
                  id="sf-drawer-categories-heading"
                  className="sf-catalog-drawer__section-title"
                >
                  CATEGORÍAS
                </h3>
              </div>
              <div className="sf-drawer-cat-pills">
                {categories.map((cat) => (
                  <CategoryChip
                    key={cat.id}
                    category={cat}
                    onSelect={(categoryId) => {
                      onSelectCategory(categoryId);
                      onClose();
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="sf-drawer-stagger" style={staggerStyle(3)}>
          <DrawerAccountFooter
            activeUser={activeUser}
            favoritesCount={favoritesCount}
            onOpenFavorites={onOpenFavorites}
            onNavigate={onNavigate}
            onOpenBackoffice={onOpenBackoffice}
            onLogout={onLogout}
            onClose={onClose}
          />
        </div>
      </aside>
    </div>
  );
}
