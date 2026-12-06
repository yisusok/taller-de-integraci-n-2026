import { useState } from 'react';
import { formatArs } from '../Catalog/api';
import type { Categoria, Producto } from '../Catalog/api';
import {
  ICONS,
  getProductImage,
} from './storefront.types';
import {
  DISCIPLINE_OPTIONS,
  countActiveFilters,
  extractCatalogFacets,
  filterAndSortProducts,
} from './catalog/catalogFilters.ts';
import type { CatalogFilters, SortOption } from './catalog/catalogFilters.ts';
import { FiltersSidebar } from './catalog/FiltersSidebar.tsx';
import { FiltersSheet } from './catalog/FiltersSheet.tsx';
import { ActiveFilterChips } from './catalog/ActiveFilterChips.tsx';

interface CatalogViewProps {
  products: Producto[];
  categories: Categoria[];
  total: number;
  loading: boolean;
  error: string | null;
  filters: CatalogFilters;
  favorites: string[];
  isAdmin: boolean;
  onUpdateFilters: (patch: Partial<CatalogFilters>) => void;
  onReplaceFilters: (nextFilters: CatalogFilters) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  onOpenProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onOpenBackoffice: () => void;
}

export function CatalogView({
  products,
  categories,
  total,
  loading,
  error,
  filters,
  favorites,
  isAdmin,
  onUpdateFilters,
  onReplaceFilters,
  onResetFilters,
  onRetry,
  onLoadMore,
  onOpenProduct,
  onToggleFavorite,
  onOpenBackoffice,
}: CatalogViewProps) {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const facets = extractCatalogFacets(products);
  const visibleProducts = filterAndSortProducts(products, filters);
  const activeCount = countActiveFilters(filters, facets.priceBounds);
  const hasAnyFilter = activeCount > 0;

  const singleCategory =
    filters.categoriaIds.length === 1
      ? categories.find((c) => c.id === filters.categoriaIds[0])
      : undefined;
  const singleSport =
    filters.sportTags.length === 1
      ? DISCIPLINE_OPTIONS.find((d) => d.tag === filters.sportTags[0])
      : undefined;

  const heroEyebrow = singleSport
    ? 'SNEACKERS · DISCIPLINA'
    : singleCategory
      ? 'SNEACKERS · CATEGORÍA'
      : filters.marcas.length === 1
        ? 'SNEACKERS · MARCA'
        : 'SNEACKERS · CATÁLOGO';

  const heroTitle =
    singleSport?.name ||
    singleCategory?.nombre ||
    (filters.marcas.length === 1 ? filters.marcas[0] : '') ||
    (filters.search ? `Resultados: ${filters.search}` : 'Catálogo Completo');

  const countLabel = `${visibleProducts.length} ${
    visibleProducts.length === 1 ? 'producto' : 'productos'
  }`;

  return (
    <div className="sf-catalog-view">
      <section className="sf-catalog-hero">
        <div className="sf-container sf-catalog-hero__inner">
          <div className="sf-catalog-hero__accent-bar">
            <p className="sf-catalog-hero__eyebrow">{heroEyebrow}</p>
            <div className="sf-catalog-hero__title-row">
              <h1 className="sf-catalog-hero__title">{heroTitle}</h1>
              {hasAnyFilter && (
                <span className="sf-catalog-hero__pill">{countLabel}</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="sf-section sf-section--catalog">
        <div className="sf-container">
          <div className="sf-catalog-shell">
            <FiltersSidebar
              filters={filters}
              categories={categories}
              facets={facets}
              activeCount={activeCount}
              onUpdateFilters={onUpdateFilters}
              onResetFilters={onResetFilters}
            />

            <div className="sf-catalog-main">
              <div className="sf-catalog-toolbar">
                <div className="sf-catalog-toolbar__left">
                  <button
                    type="button"
                    className="sf-filters-trigger"
                    onClick={() => setMobileSheetOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={mobileSheetOpen}
                  >
                    <span>
                      Filtros{activeCount > 0 ? ` · ${activeCount}` : ''}
                    </span>
                  </button>
                  <p className="sf-catalog-count" aria-live="polite">
                    {countLabel}
                  </p>
                </div>

                <div className="sf-catalog-sort">
                  <label className="sf-select-wrap">
                    <select
                      className="sf-select"
                      value={filters.sort}
                      onChange={(e) =>
                        onUpdateFilters({ sort: e.target.value as SortOption })
                      }
                      aria-label="Ordenar productos"
                    >
                      <option value="featured">Ordenar: Destacados</option>
                      <option value="price-asc">Menor precio</option>
                      <option value="price-desc">Mayor precio</option>
                      <option value="newest">Más recientes</option>
                    </select>
                    <img
                      src={ICONS.chevronDown}
                      alt=""
                      aria-hidden="true"
                      className="sf-select-caret"
                    />
                  </label>
                </div>
              </div>

              <ActiveFilterChips
                filters={filters}
                categories={categories}
                colors={facets.colors}
                priceBounds={facets.priceBounds}
                onUpdateFilters={onUpdateFilters}
              />

              {error ? (
                <div className="sf-state-box sf-state-box--error" role="alert">
                  <p>{error}</p>
                  <button
                    type="button"
                    className="sf-btn sf-btn--primary"
                    onClick={onRetry}
                  >
                    Reintentar
                  </button>
                </div>
              ) : loading && products.length === 0 ? (
                <div className="sf-state-box">Cargando catálogo de productos…</div>
              ) : visibleProducts.length === 0 ? (
                <div className="sf-state-box">
                  <p>
                    {hasAnyFilter
                      ? 'No encontramos productos que coincidan con los filtros seleccionados.'
                      : 'Todavía no hay productos publicados en la tienda.'}
                  </p>
                  <div className="sf-state-box__actions">
                    {hasAnyFilter && (
                      <button
                        type="button"
                        className="sf-btn sf-btn--outline"
                        onClick={onResetFilters}
                      >
                        Limpiar filtros
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        className="sf-btn sf-btn--primary"
                        onClick={onOpenBackoffice}
                      >
                        Cargar productos en Backoffice
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="sf-compact-grid">
                    {visibleProducts.map((prod, index) => {
                      const isFav = favorites.includes(prod.id);
                      const outOfStock = prod.stock_total <= 0;
                      return (
                        <article
                          key={prod.id}
                          className={`sf-compact-card ${outOfStock ? 'is-out' : ''}`}
                          onClick={() => onOpenProduct(prod.id)}
                        >
                          <div className="sf-compact-card__media">
                            <img
                              src={getProductImage(prod, index)}
                              alt={prod.nombre}
                              className="sf-compact-card__img"
                            />
                            {outOfStock && (
                              <span className="sf-stock-pill">Sin stock</span>
                            )}
                            <button
                              type="button"
                              className="sf-heart-chip"
                              aria-label={
                                isFav
                                  ? 'Quitar de favoritos'
                                  : 'Agregar a favoritos'
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(prod.id);
                              }}
                            >
                              <img
                                src={
                                  isFav
                                    ? ICONS.heartActive
                                    : ICONS.heartOutline
                                }
                                alt=""
                                aria-hidden="true"
                                className="sf-icon"
                              />
                            </button>
                          </div>
                          <div className="sf-compact-card__body">
                            <h2 className="sf-compact-card__title">
                              {prod.nombre}
                            </h2>
                            <p className="sf-compact-card__sub">
                              {prod.marca} ·{' '}
                              {prod.categoria?.nombre || 'Calzado'}
                            </p>
                            <p className="sf-compact-card__price">
                              {formatArs(prod.precio)}
                            </p>
                            {prod.variantes.length > 0 && (
                              <p className="sf-compact-card__variants">
                                {prod.variantes.length}{' '}
                                {prod.variantes.length === 1
                                  ? 'variante'
                                  : 'variantes'}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {products.length < total && (
                    <div className="sf-pagination">
                      <button
                        type="button"
                        className="sf-btn sf-btn--outline"
                        onClick={onLoadMore}
                        disabled={loading}
                      >
                        {loading ? 'Cargando…' : 'Ver más productos'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <FiltersSheet
        open={mobileSheetOpen}
        filters={filters}
        products={products}
        categories={categories}
        facets={facets}
        onApply={onReplaceFilters}
        onClose={() => setMobileSheetOpen(false)}
      />
    </div>
  );
}
