import { useState } from 'react';
import type { Categoria } from '../../Catalog/api.ts';
import {
  DISCIPLINE_OPTIONS,
  normalizeText,
} from './catalogFilters.ts';
import type {
  CatalogFacets,
  CatalogFilters,
} from './catalogFilters.ts';
import { SizePicker } from './SizePicker.tsx';
import { ColorPicker } from './ColorPicker.tsx';
import { PriceRangeSlider } from './PriceRangeSlider.tsx';

interface FilterGroupsListProps {
  idPrefix: string;
  filters: CatalogFilters;
  categories: Categoria[];
  facets: CatalogFacets;
  priceDebounceMs?: number;
  onUpdateFilters: (patch: Partial<CatalogFilters>) => void;
}

const BRAND_COLLAPSE_LIMIT = 6;

function toggleStringItem(list: string[], value: string, useNormalized = false): string[] {
  const target = useNormalized ? normalizeText(value) : value;
  const exists = list.some((item) =>
    useNormalized ? normalizeText(item) === target : item === target,
  );
  if (exists) {
    return list.filter((item) =>
      useNormalized ? normalizeText(item) !== target : item !== target,
    );
  }
  return [...list, value];
}

export function FilterGroupsList({
  idPrefix,
  filters,
  categories,
  facets,
  priceDebounceMs = 220,
  onUpdateFilters,
}: FilterGroupsListProps) {
  const [brandSearch, setBrandSearch] = useState('');
  const [brandsExpanded, setBrandsExpanded] = useState(false);

  const normalizedBrandQuery = normalizeText(brandSearch);
  const filteredBrands = normalizedBrandQuery
    ? facets.brands.filter((brand) =>
        normalizeText(brand).includes(normalizedBrandQuery),
      )
    : facets.brands;

  const canCollapseBrands =
    !normalizedBrandQuery && filteredBrands.length > BRAND_COLLAPSE_LIMIT;
  const visibleBrands =
    canCollapseBrands && !brandsExpanded
      ? filteredBrands.slice(0, BRAND_COLLAPSE_LIMIT)
      : filteredBrands;

  return (
    <div className="sf-filter-groups">
      <div
        className="sf-filter-group"
        role="group"
        aria-labelledby={`${idPrefix}-cat-heading`}
      >
        <h3 id={`${idPrefix}-cat-heading`} className="sf-filter-group__title">
          Categoría
        </h3>
        {categories.length === 0 ? (
          <p className="sf-filter-empty">Sin categorías disponibles.</p>
        ) : (
          <div className="sf-checkbox-list">
            {categories.map((cat) => {
              const checked = filters.categoriaIds.includes(cat.id);
              const inputId = `${idPrefix}-cat-${cat.id}`;
              return (
                <label
                  key={cat.id}
                  htmlFor={inputId}
                  className={`sf-checkbox-row ${checked ? 'is-checked' : ''}`}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      onUpdateFilters({
                        categoriaIds: toggleStringItem(
                          filters.categoriaIds,
                          cat.id,
                        ),
                      })
                    }
                  />
                  <span>{cat.nombre}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div
        className="sf-filter-group"
        role="group"
        aria-labelledby={`${idPrefix}-sport-heading`}
      >
        <h3 id={`${idPrefix}-sport-heading`} className="sf-filter-group__title">
          Deporte / Uso
        </h3>
        <div className="sf-checkbox-list">
          {DISCIPLINE_OPTIONS.map((disc) => {
            const checked = filters.sportTags.includes(disc.tag);
            const inputId = `${idPrefix}-sport-${disc.id}`;
            return (
              <label
                key={disc.id}
                htmlFor={inputId}
                className={`sf-checkbox-row ${checked ? 'is-checked' : ''}`}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onUpdateFilters({
                      sportTags: toggleStringItem(
                        filters.sportTags,
                        disc.tag,
                        true,
                      ),
                    })
                  }
                />
                <span>{disc.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div
        className="sf-filter-group"
        role="group"
        aria-labelledby={`${idPrefix}-brand-heading`}
      >
        <h3 id={`${idPrefix}-brand-heading`} className="sf-filter-group__title">
          Marca
        </h3>
        {facets.brands.length > BRAND_COLLAPSE_LIMIT && (
          <input
            type="search"
            className="sf-filter-search"
            value={brandSearch}
            onChange={(e) => setBrandSearch(e.target.value)}
            placeholder="Buscar marca…"
            aria-label="Buscar marca"
          />
        )}
        {visibleBrands.length === 0 ? (
          <p className="sf-filter-empty">Sin marcas coincidentes.</p>
        ) : (
          <div className="sf-checkbox-list">
            {visibleBrands.map((brand) => {
              const checked = filters.marcas.some(
                (item) => normalizeText(item) === normalizeText(brand),
              );
              const inputId = `${idPrefix}-brand-${normalizeText(brand).replace(/\s+/g, '-')}`;
              return (
                <label
                  key={brand}
                  htmlFor={inputId}
                  className={`sf-checkbox-row ${checked ? 'is-checked' : ''}`}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      onUpdateFilters({
                        marcas: toggleStringItem(filters.marcas, brand, true),
                      })
                    }
                  />
                  <span>{brand}</span>
                </label>
              );
            })}
          </div>
        )}
        {canCollapseBrands && (
          <button
            type="button"
            className="sf-filter-more-btn"
            onClick={() => setBrandsExpanded((prev) => !prev)}
          >
            {brandsExpanded
              ? 'Ver menos'
              : `Ver más (${filteredBrands.length - BRAND_COLLAPSE_LIMIT})`}
          </button>
        )}
      </div>

      <div className="sf-filter-group">
        <p className="sf-filter-group__title">Talle</p>
        <SizePicker
          sizes={facets.sizes}
          selectedSizes={filters.talles}
          onToggle={(sizeVal) =>
            onUpdateFilters({
              talles: toggleStringItem(filters.talles, sizeVal, true),
            })
          }
        />
      </div>

      <div className="sf-filter-group">
        <p className="sf-filter-group__title">Color</p>
        <ColorPicker
          colors={facets.colors}
          selectedColors={filters.colores}
          onToggle={(colorKey) =>
            onUpdateFilters({
              colores: toggleStringItem(filters.colores, colorKey, true),
            })
          }
        />
      </div>

      <div className="sf-filter-group">
        <p className="sf-filter-group__title">Precio</p>
        <PriceRangeSlider
          min={facets.priceBounds.min}
          max={facets.priceBounds.max}
          valueMin={filters.priceMin}
          valueMax={filters.priceMax}
          debounceMs={priceDebounceMs}
          onChange={(nextMin, nextMax) =>
            onUpdateFilters({ priceMin: nextMin, priceMax: nextMax })
          }
        />
      </div>

      <div className="sf-filter-group sf-filter-group--last">
        <label
          htmlFor={`${idPrefix}-only-stock`}
          className="sf-switch-row"
        >
          <span className="sf-switch-row__label">Solo con stock</span>
          <button
            id={`${idPrefix}-only-stock`}
            type="button"
            role="switch"
            aria-checked={filters.onlyInStock}
            className={`sf-switch ${filters.onlyInStock ? 'is-on' : ''}`}
            onClick={() =>
              onUpdateFilters({ onlyInStock: !filters.onlyInStock })
            }
          >
            <span className="sf-switch__thumb" aria-hidden="true" />
          </button>
        </label>
      </div>
    </div>
  );
}
