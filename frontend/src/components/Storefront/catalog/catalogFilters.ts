import type { Categoria, Producto } from '../../Catalog/api.ts';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

export interface CatalogFilters {
  search: string;
  categoriaIds: string[];
  sportTags: string[];
  marcas: string[];
  talles: string[];
  colores: string[];
  priceMin: number | null;
  priceMax: number | null;
  sort: SortOption;
  onlyInStock: boolean;
}

export interface PriceBounds {
  min: number;
  max: number;
}

export interface DisciplineOption {
  id: string;
  tag: string;
  name: string;
}

export interface SizeFacet {
  value: string;
  key: string;
  inStock: boolean;
}

export interface ColorSwatch {
  hex: string | null;
  background: string;
  isLight: boolean;
  isMapped: boolean;
}

export interface ColorFacet {
  key: string;
  label: string;
  swatch: ColorSwatch;
  inStock: boolean;
}

export interface CatalogFacets {
  brands: string[];
  sizes: SizeFacet[];
  colors: ColorFacet[];
  priceBounds: PriceBounds;
}

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  search: '',
  categoriaIds: [],
  sportTags: [],
  marcas: [],
  talles: [],
  colores: [],
  priceMin: null,
  priceMax: null,
  sort: 'featured',
  onlyInStock: false,
};

export const DISCIPLINE_OPTIONS: DisciplineOption[] = [
  { id: 'running', tag: 'running', name: 'Running' },
  { id: 'futbol', tag: 'futbol', name: 'Fútbol' },
  { id: 'basquet', tag: 'basquet', name: 'Básquet' },
  { id: 'tenis', tag: 'tenis', name: 'Tenis / Padel' },
  { id: 'training', tag: 'training', name: 'Training / Gimnasio' },
  { id: 'urbano', tag: 'urbano', name: 'Lifestyle / Urbano' },
];

const DISCIPLINE_KEYWORDS: Record<string, string[]> = {
  running: ['running', 'run', 'correr', 'maraton'],
  futbol: ['futbol', 'botin', 'mercurial', 'salomon', 'papi'],
  basquet: ['basquet', 'basket', 'basketball'],
  tenis: ['tenis', 'padel', 'paddle', 'tennis'],
  training: ['training', 'gym', 'gimnasio', 'entrenamiento', 'fitness', 'crossfit'],
  urbano: ['urbano', 'urbana', 'urbanas', 'casual', 'casuales', 'lifestyle', 'diario'],
};

const COLOR_HEX_MAP: Record<string, string> = {
  negro: '#141518',
  black: '#141518',
  blanco: '#ffffff',
  white: '#ffffff',
  'off white': '#f5f0e6',
  hueso: '#f2ece1',
  crema: '#f3ead8',
  beige: '#dfd3be',
  arena: '#d9cbb3',
  gris: '#8d939e',
  gray: '#8d939e',
  grey: '#8d939e',
  'gris claro': '#c8cdd5',
  'gris oscuro': '#4a505c',
  plomo: '#525866',
  titanio: '#6e7480',
  plata: '#c0c6cf',
  plateado: '#c0c6cf',
  silver: '#c0c6cf',
  rojo: '#dc141b',
  red: '#dc141b',
  carmesi: '#b91c1c',
  bordo: '#7f1d1d',
  vino: '#6d1725',
  azul: '#2563eb',
  blue: '#2563eb',
  'azul marino': '#1e3a5f',
  marino: '#1e3a5f',
  navy: '#1e3a5f',
  celeste: '#38bdf8',
  turquesa: '#14b8a6',
  cian: '#06b6d4',
  verde: '#16a34a',
  green: '#16a34a',
  'verde oliva': '#65743a',
  oliva: '#65743a',
  menta: '#34d399',
  amarillo: '#eab308',
  yellow: '#eab308',
  mostaza: '#ca8a04',
  dorado: '#d4af37',
  oro: '#d4af37',
  gold: '#d4af37',
  naranja: '#f97316',
  orange: '#f97316',
  coral: '#fb7185',
  rosa: '#ec4899',
  pink: '#ec4899',
  fucsia: '#d946ef',
  salmon: '#fa8072',
  violeta: '#7c3aed',
  morado: '#7e22ce',
  lila: '#a78bfa',
  purple: '#7c3aed',
  marron: '#78492a',
  cafe: '#6b3e26',
  chocolate: '#5c3317',
  cuero: '#9c6238',
  camel: '#c19a6b',
  brown: '#78492a',
};

const arsCurrencyFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

export function formatArsPrice(amount: number): string {
  return arsCurrencyFormatter.format(amount);
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function toDisplayLabel(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function compareSizes(a: string, b: string): number {
  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
    return numA - numB;
  }
  return a.localeCompare(b, 'es');
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.82;
}

export function resolveColorSwatch(rawColor: string): ColorSwatch {
  const trimmed = rawColor.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)) {
    return {
      hex: trimmed,
      background: trimmed,
      isLight: isLightHex(trimmed),
      isMapped: true,
    };
  }

  const normalized = normalizeText(trimmed);
  const direct = COLOR_HEX_MAP[normalized];
  if (direct) {
    return {
      hex: direct,
      background: direct,
      isLight: isLightHex(direct),
      isMapped: true,
    };
  }

  const parts = trimmed
    .split(/[/\-+,|]+/)
    .map((part) => COLOR_HEX_MAP[normalizeText(part)])
    .filter((hex): hex is string => Boolean(hex));

  if (parts.length >= 2) {
    return {
      hex: parts[0],
      background: `linear-gradient(135deg, ${parts[0]} 50%, ${parts[1]} 50%)`,
      isLight: isLightHex(parts[0]) && isLightHex(parts[1]),
      isMapped: true,
    };
  }

  return {
    hex: null,
    background:
      'conic-gradient(from 45deg, #e5e7eb, #9ca3af, #f3f4f6, #6b7280, #e5e7eb)',
    isLight: true,
    isMapped: false,
  };
}

export function productMatchesDiscipline(
  product: Producto,
  tag: string,
): boolean {
  const normalizedTag = normalizeText(tag);
  if (!normalizedTag) {
    return true;
  }
  const keywords = DISCIPLINE_KEYWORDS[normalizedTag] ?? [normalizedTag];
  const fields = [
    ...product.etiquetas,
    product.uso_recomendado ?? '',
    product.categoria?.nombre ?? '',
    product.nombre,
  ].map(normalizeText);

  return fields.some((field) => keywords.some((kw) => field.includes(kw)));
}

export function getCatalogPriceBounds(products: Producto[]): PriceBounds {
  if (products.length === 0) {
    return { min: 0, max: 0 };
  }
  let min = Infinity;
  let max = -Infinity;
  for (const product of products) {
    const price = Number(product.precio);
    if (!Number.isFinite(price)) continue;
    if (price < min) min = price;
    if (price > max) max = price;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: 0, max: 0 };
  }
  return {
    min: Math.max(0, Math.floor(min)),
    max: Math.max(0, Math.ceil(max)),
  };
}

export function extractCatalogFacets(products: Producto[]): CatalogFacets {
  const brandMap = new Map<string, string>();
  const sizeMap = new Map<string, SizeFacet>();
  const colorMap = new Map<string, ColorFacet>();

  for (const product of products) {
    const cleanBrand = product.marca.trim().replace(/\s+/g, ' ');
    const brandKey = normalizeText(cleanBrand);
    if (brandKey && !brandMap.has(brandKey)) {
      brandMap.set(brandKey, cleanBrand);
    }

    for (const variant of product.variantes) {
      const hasStock = variant.stock_actual > 0;
      const cleanSize = variant.talle.trim().replace(/\s+/g, ' ');
      const sizeKey = normalizeText(cleanSize);
      if (sizeKey) {
        const existingSize = sizeMap.get(sizeKey);
        if (existingSize) {
          if (hasStock) existingSize.inStock = true;
        } else {
          sizeMap.set(sizeKey, {
            value: cleanSize,
            key: sizeKey,
            inStock: hasStock,
          });
        }
      }

      const cleanColor = variant.color.trim().replace(/\s+/g, ' ');
      const colorKey = normalizeText(cleanColor);
      if (colorKey) {
        const existingColor = colorMap.get(colorKey);
        if (existingColor) {
          if (hasStock) existingColor.inStock = true;
        } else {
          colorMap.set(colorKey, {
            key: colorKey,
            label: toDisplayLabel(cleanColor),
            swatch: resolveColorSwatch(cleanColor),
            inStock: hasStock,
          });
        }
      }
    }
  }

  return {
    brands: Array.from(brandMap.values()).sort((a, b) =>
      a.localeCompare(b, 'es'),
    ),
    sizes: Array.from(sizeMap.values()).sort((a, b) =>
      compareSizes(a.value, b.value),
    ),
    colors: Array.from(colorMap.values()).sort((a, b) =>
      a.label.localeCompare(b.label, 'es'),
    ),
    priceBounds: getCatalogPriceBounds(products),
  };
}

export function hasCustomPriceRange(
  filters: Pick<CatalogFilters, 'priceMin' | 'priceMax'>,
  priceBounds: PriceBounds,
): boolean {
  if (priceBounds.max <= priceBounds.min) {
    return false;
  }
  const effectiveMin = filters.priceMin ?? priceBounds.min;
  const effectiveMax = filters.priceMax ?? priceBounds.max;
  return effectiveMin > priceBounds.min || effectiveMax < priceBounds.max;
}

export function countActiveFilters(
  filters: CatalogFilters,
  priceBounds: PriceBounds,
): number {
  let count =
    filters.categoriaIds.length +
    filters.sportTags.length +
    filters.marcas.length +
    filters.talles.length +
    filters.colores.length;

  if (hasCustomPriceRange(filters, priceBounds)) count += 1;
  if (filters.onlyInStock) count += 1;
  if (filters.search.trim()) count += 1;

  return count;
}

export function filterAndSortProducts(
  products: Producto[],
  filters: CatalogFilters,
): Producto[] {
  const categorySet = new Set(filters.categoriaIds);
  const normalizedCategorySet = new Set(
    filters.categoriaIds.map((id) => normalizeText(id).replace(/\s+/g, '-')),
  );
  const brandSet = new Set(filters.marcas.map(normalizeText).filter(Boolean));
  const sizeSet = new Set(filters.talles.map(normalizeText).filter(Boolean));
  const colorSet = new Set(filters.colores.map(normalizeText).filter(Boolean));
  const searchQuery = normalizeText(filters.search);

  const filtered = products.filter((product) => {
    if (filters.onlyInStock && product.stock_total <= 0) {
      return false;
    }

    if (categorySet.size > 0) {
      const catSlug = product.categoria?.nombre
        ? normalizeText(product.categoria.nombre).replace(/\s+/g, '-')
        : '';
      if (
        !categorySet.has(product.categoria_id) &&
        (!catSlug || !normalizedCategorySet.has(catSlug))
      ) {
        return false;
      }
    }

    if (
      filters.sportTags.length > 0 &&
      !filters.sportTags.some((tag) => productMatchesDiscipline(product, tag))
    ) {
      return false;
    }

    if (brandSet.size > 0 && !brandSet.has(normalizeText(product.marca))) {
      return false;
    }

    if (sizeSet.size > 0) {
      const hasSize = product.variantes.some(
        (variant) =>
          sizeSet.has(normalizeText(variant.talle)) &&
          (!filters.onlyInStock || variant.stock_actual > 0),
      );
      if (!hasSize) return false;
    }

    if (colorSet.size > 0) {
      const hasColor = product.variantes.some(
        (variant) =>
          colorSet.has(normalizeText(variant.color)) &&
          (!filters.onlyInStock || variant.stock_actual > 0),
      );
      if (!hasColor) return false;
    }

    if (filters.priceMin !== null && product.precio < filters.priceMin) {
      return false;
    }

    if (filters.priceMax !== null && product.precio > filters.priceMax) {
      return false;
    }

    if (searchQuery) {
      const haystack = [
        product.nombre,
        product.marca,
        product.sku,
        product.descripcion ?? '',
        product.uso_recomendado ?? '',
        product.categoria?.nombre ?? '',
        ...product.etiquetas,
      ]
        .map(normalizeText)
        .join(' ');
      if (!haystack.includes(searchQuery)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];

  sorted.sort((a, b) => {
    if (!filters.onlyInStock) {
      const aStock = a.stock_total > 0 ? 1 : 0;
      const bStock = b.stock_total > 0 ? 1 : 0;
      if (aStock !== bStock) {
        return bStock - aStock;
      }
    }

    if (filters.sort === 'price-asc') {
      return a.precio - b.precio;
    }
    if (filters.sort === 'price-desc') {
      return b.precio - a.precio;
    }
    if (filters.sort === 'newest') {
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return 0;
  });

  return sorted;
}

const CATEGORY_PARAM = 'categoria';
const SPORT_PARAM = 'deporte';
const BRAND_PARAM = 'marca';
const SIZE_PARAM = 'talle';
const COLOR_PARAM = 'color';
const PRICE_PARAM = 'precio';
const STOCK_PARAM = 'stock';
const SORT_PARAM = 'orden';
const SEARCH_PARAM = 'q';
const VIEW_PARAM = 'vista';

const CATALOG_QUERY_KEYS = [
  CATEGORY_PARAM,
  SPORT_PARAM,
  BRAND_PARAM,
  SIZE_PARAM,
  COLOR_PARAM,
  PRICE_PARAM,
  STOCK_PARAM,
  SORT_PARAM,
  SEARCH_PARAM,
];

function splitCsvParam(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  );
}

export function resolveCategoryIdsFromParam(
  rawValues: string[],
  categories: Categoria[],
): string[] {
  if (rawValues.length === 0) return [];
  const resolved = new Set<string>();

  for (const raw of rawValues) {
    const direct = categories.find((c) => c.id === raw);
    if (direct) {
      resolved.add(direct.id);
      continue;
    }
    const normalizedRaw = normalizeText(raw);
    const byName = categories.find(
      (c) => normalizeText(c.nombre) === normalizedRaw,
    );
    if (byName) {
      resolved.add(byName.id);
      continue;
    }
    resolved.add(raw);
  }

  return Array.from(resolved);
}

export function hasCatalogParamsInSearch(searchString: string): boolean {
  const params = new URLSearchParams(searchString);
  if (params.get(VIEW_PARAM) === 'catalogo') {
    return true;
  }
  return CATALOG_QUERY_KEYS.some((key) => {
    const val = params.get(key);
    return val !== null && val.trim().length > 0;
  });
}

export function parseCatalogFiltersFromSearch(
  searchString: string,
  categories: Categoria[] = [],
): CatalogFilters {
  const params = new URLSearchParams(searchString);

  const rawCategories = splitCsvParam(params.get(CATEGORY_PARAM));
  const categoriaIds =
    categories.length > 0
      ? resolveCategoryIdsFromParam(rawCategories, categories)
      : rawCategories;

  const validSportTags = new Set(DISCIPLINE_OPTIONS.map((d) => d.tag));
  const sportTags = splitCsvParam(params.get(SPORT_PARAM))
    .map(normalizeText)
    .filter((tag) => validSportTags.has(tag));

  const marcas = splitCsvParam(params.get(BRAND_PARAM));
  const talles = splitCsvParam(params.get(SIZE_PARAM));
  const colores = splitCsvParam(params.get(COLOR_PARAM)).map(normalizeText);

  let priceMin: number | null = null;
  let priceMax: number | null = null;
  const priceRaw = params.get(PRICE_PARAM)?.trim();
  if (priceRaw) {
    const match = /^(\d+)-(\d+)$/.exec(priceRaw);
    if (match) {
      const minVal = Number(match[1]);
      const maxVal = Number(match[2]);
      if (Number.isFinite(minVal) && Number.isFinite(maxVal)) {
        priceMin = Math.min(minVal, maxVal);
        priceMax = Math.max(minVal, maxVal);
      }
    }
  }

  const rawSort = params.get(SORT_PARAM);
  const sort: SortOption =
    rawSort === 'price-asc' || rawSort === 'price-desc' || rawSort === 'newest'
      ? rawSort
      : 'featured';

  const onlyInStock = params.get(STOCK_PARAM) === '1';
  const search = params.get(SEARCH_PARAM)?.trim() || '';

  return {
    search,
    categoriaIds,
    sportTags,
    marcas,
    talles,
    colores,
    priceMin,
    priceMax,
    sort,
    onlyInStock,
  };
}

export function serializeCatalogFiltersToSearch(
  filters: CatalogFilters,
  options: {
    categories?: Categoria[];
    priceBounds?: PriceBounds;
    includeCatalogView?: boolean;
  } = {},
): string {
  const {
    categories = [],
    priceBounds = { min: 0, max: 0 },
    includeCatalogView = false,
  } = options;
  const params = new URLSearchParams();

  if (includeCatalogView) {
    params.set(VIEW_PARAM, 'catalogo');
  }

  if (filters.categoriaIds.length > 0) {
    const serializedCategories = filters.categoriaIds.map((id) => {
      const cat = categories.find((c) => c.id === id);
      return cat ? normalizeText(cat.nombre).replace(/\s+/g, '-') : id;
    });
    params.set(CATEGORY_PARAM, serializedCategories.join(','));
  }

  if (filters.sportTags.length > 0) {
    params.set(SPORT_PARAM, filters.sportTags.join(','));
  }

  if (filters.marcas.length > 0) {
    params.set(BRAND_PARAM, filters.marcas.join(','));
  }

  if (filters.talles.length > 0) {
    params.set(SIZE_PARAM, filters.talles.join(','));
  }

  if (filters.colores.length > 0) {
    params.set(COLOR_PARAM, filters.colores.map(normalizeText).join(','));
  }

  const hasCustomBounds =
    priceBounds.max > priceBounds.min
      ? hasCustomPriceRange(filters, priceBounds)
      : filters.priceMin !== null || filters.priceMax !== null;

  if (hasCustomBounds) {
    const min = filters.priceMin ?? priceBounds.min;
    const max =
      filters.priceMax ?? (priceBounds.max > 0 ? priceBounds.max : min);
    params.set(PRICE_PARAM, `${Math.round(min)}-${Math.round(max)}`);
  }

  if (filters.onlyInStock) {
    params.set(STOCK_PARAM, '1');
  }

  if (filters.sort !== 'featured') {
    params.set(SORT_PARAM, filters.sort);
  }

  if (filters.search.trim()) {
    params.set(SEARCH_PARAM, filters.search.trim());
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

function sameStringList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, index) => val === b[index]);
}

export function areCatalogFiltersEqual(
  a: CatalogFilters,
  b: CatalogFilters,
): boolean {
  return (
    a.search === b.search &&
    a.sort === b.sort &&
    a.onlyInStock === b.onlyInStock &&
    a.priceMin === b.priceMin &&
    a.priceMax === b.priceMax &&
    sameStringList(a.categoriaIds, b.categoriaIds) &&
    sameStringList(a.sportTags, b.sportTags) &&
    sameStringList(a.marcas, b.marcas) &&
    sameStringList(a.talles, b.talles) &&
    sameStringList(a.colores, b.colores)
  );
}
