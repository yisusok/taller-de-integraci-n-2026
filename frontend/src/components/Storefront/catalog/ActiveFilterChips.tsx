import type { Categoria } from '../../Catalog/api.ts';
import {
  DISCIPLINE_OPTIONS,
  formatArsPrice,
  hasCustomPriceRange,
  normalizeText,
} from './catalogFilters.ts';
import type { CatalogFilters, ColorFacet, PriceBounds } from './catalogFilters.ts';

interface ActiveFilterChipsProps {
  filters: CatalogFilters;
  categories: Categoria[];
  colors: ColorFacet[];
  priceBounds: PriceBounds;
  onUpdateFilters: (patch: Partial<CatalogFilters>) => void;
}

interface FilterChipItem {
  id: string;
  label: string;
  ariaLabel: string;
  onRemove: () => void;
}

export function ActiveFilterChips({
  filters,
  categories,
  colors,
  priceBounds,
  onUpdateFilters,
}: ActiveFilterChipsProps) {
  const chips: FilterChipItem[] = [];

  for (const catId of filters.categoriaIds) {
    const catName =
      categories.find((c) => c.id === catId)?.nombre ?? 'Categoría';
    chips.push({
      id: `cat-${catId}`,
      label: catName,
      ariaLabel: `Quitar filtro de categoría ${catName}`,
      onRemove: () =>
        onUpdateFilters({
          categoriaIds: filters.categoriaIds.filter((id) => id !== catId),
        }),
    });
  }

  for (const tag of filters.sportTags) {
    const sportName =
      DISCIPLINE_OPTIONS.find((d) => d.tag === tag)?.name ?? tag;
    chips.push({
      id: `sport-${tag}`,
      label: sportName,
      ariaLabel: `Quitar filtro de deporte ${sportName}`,
      onRemove: () =>
        onUpdateFilters({
          sportTags: filters.sportTags.filter((item) => item !== tag),
        }),
    });
  }

  for (const brand of filters.marcas) {
    chips.push({
      id: `brand-${brand}`,
      label: brand,
      ariaLabel: `Quitar filtro de marca ${brand}`,
      onRemove: () =>
        onUpdateFilters({
          marcas: filters.marcas.filter(
            (item) => normalizeText(item) !== normalizeText(brand),
          ),
        }),
    });
  }

  for (const size of filters.talles) {
    chips.push({
      id: `size-${size}`,
      label: `Talle ${size}`,
      ariaLabel: `Quitar filtro de talle ${size}`,
      onRemove: () =>
        onUpdateFilters({
          talles: filters.talles.filter(
            (item) => normalizeText(item) !== normalizeText(size),
          ),
        }),
    });
  }

  for (const colorKey of filters.colores) {
    const colorLabel =
      colors.find((c) => c.key === normalizeText(colorKey))?.label ?? colorKey;
    chips.push({
      id: `color-${colorKey}`,
      label: `Color: ${colorLabel}`,
      ariaLabel: `Quitar filtro de color ${colorLabel}`,
      onRemove: () =>
        onUpdateFilters({
          colores: filters.colores.filter(
            (item) => normalizeText(item) !== normalizeText(colorKey),
          ),
        }),
    });
  }

  if (hasCustomPriceRange(filters, priceBounds)) {
    const minVal = filters.priceMin ?? priceBounds.min;
    const maxVal = filters.priceMax ?? priceBounds.max;
    const label = `${formatArsPrice(minVal)} – ${formatArsPrice(maxVal)}`;
    chips.push({
      id: 'price-range',
      label,
      ariaLabel: `Quitar filtro de precio ${label}`,
      onRemove: () => onUpdateFilters({ priceMin: null, priceMax: null }),
    });
  }

  if (filters.onlyInStock) {
    chips.push({
      id: 'only-stock',
      label: 'Solo con stock',
      ariaLabel: 'Quitar filtro Solo con stock',
      onRemove: () => onUpdateFilters({ onlyInStock: false }),
    });
  }

  if (filters.search.trim()) {
    const q = filters.search.trim();
    chips.push({
      id: 'search-query',
      label: `"${q}"`,
      ariaLabel: `Quitar búsqueda ${q}`,
      onRemove: () => onUpdateFilters({ search: '' }),
    });
  }

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className="sf-filter-chips" aria-label="Filtros aplicados">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          className="sf-filter-chip"
          aria-label={chip.ariaLabel}
          onClick={chip.onRemove}
        >
          <span>{chip.label}</span>
          <span className="sf-filter-chip__close" aria-hidden="true">
            ✕
          </span>
        </button>
      ))}
    </div>
  );
}
