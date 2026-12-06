import { useEffect, useRef, useState } from 'react';
import type { Categoria, Producto } from '../../Catalog/api.ts';
import {
  DEFAULT_CATALOG_FILTERS,
  countActiveFilters,
  filterAndSortProducts,
} from './catalogFilters.ts';
import type { CatalogFacets, CatalogFilters } from './catalogFilters.ts';
import { FilterGroupsList } from './FilterGroupsList.tsx';

interface FiltersSheetProps {
  open: boolean;
  filters: CatalogFilters;
  products: Producto[];
  categories: Categoria[];
  facets: CatalogFacets;
  onApply: (nextFilters: CatalogFilters) => void;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function FiltersSheet({
  open,
  filters,
  products,
  categories,
  facets,
  onApply,
  onClose,
}: FiltersSheetProps) {
  const [draft, setDraft] = useState<CatalogFilters>(filters);
  const [wasOpen, setWasOpen] = useState(open);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(filters);
    }
  }

  useEffect(() => {
    if (!open) return;

    returnFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      returnFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const previewCount = filterAndSortProducts(products, draft).length;
  const draftActiveCount = countActiveFilters(draft, facets.priceBounds);

  const handleClearDraft = () => {
    setDraft({
      ...DEFAULT_CATALOG_FILTERS,
      search: draft.search,
      sort: draft.sort,
    });
  };

  const handleApplyAndClose = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div
      className="sf-sheet-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <section
        ref={dialogRef}
        className="sf-filters-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sf-filters-sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sf-filters-sheet__head">
          <div>
            <h2 id="sf-filters-sheet-title" className="sf-filters-sheet__title">
              Filtros{draftActiveCount > 0 ? ` · ${draftActiveCount}` : ''}
            </h2>
          </div>
          <div className="sf-filters-sheet__head-actions">
            {draftActiveCount > 0 && (
              <button
                type="button"
                className="sf-filters-clear"
                onClick={handleClearDraft}
              >
                Limpiar todo
              </button>
            )}
            <button
              ref={closeButtonRef}
              type="button"
              className="sf-drawer__close"
              onClick={onClose}
              aria-label="Cerrar filtros"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="sf-filters-sheet__body">
          <FilterGroupsList
            idPrefix="sheet"
            filters={draft}
            categories={categories}
            facets={facets}
            priceDebounceMs={0}
            onUpdateFilters={(patch) =>
              setDraft((prev) => ({ ...prev, ...patch }))
            }
          />
        </div>

        <div className="sf-filters-sheet__footer">
          <button
            type="button"
            className="sf-btn sf-btn--outline"
            onClick={handleClearDraft}
          >
            Limpiar
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--primary"
            onClick={handleApplyAndClose}
          >
            Ver {previewCount} {previewCount === 1 ? 'producto' : 'productos'}
          </button>
        </div>
      </section>
    </div>
  );
}
