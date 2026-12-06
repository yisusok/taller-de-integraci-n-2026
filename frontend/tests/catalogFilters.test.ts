import test from 'node:test';
import assert from 'node:assert/strict';
import type { Categoria, Producto } from '../src/components/Catalog/api.ts';
import {
  DEFAULT_CATALOG_FILTERS,
  areCatalogFiltersEqual,
  countActiveFilters,
  extractCatalogFacets,
  filterAndSortProducts,
  getCatalogPriceBounds,
  hasCatalogParamsInSearch,
  hasCustomPriceRange,
  parseCatalogFiltersFromSearch,
  resolveColorSwatch,
  serializeCatalogFiltersToSearch,
} from '../src/components/Storefront/catalog/catalogFilters.ts';

const categories: Categoria[] = [
  {
    id: 'cat-calzado',
    nombre: 'Calzado',
    descripcion: null,
    activa: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-accesorios',
    nombre: 'Accesorios',
    descripcion: null,
    activa: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

const products: Producto[] = [
  {
    id: 'p1',
    sku: 'NK-01',
    nombre: 'Nike Pegasus Run',
    descripcion: 'Zapatilla de running liviana',
    marca: 'Nike',
    precio: 90000,
    garantia: null,
    uso_recomendado: 'Running',
    etiquetas: ['running'],
    imagen_url: null,
    categoria_id: 'cat-calzado',
    categoria: { id: 'cat-calzado', nombre: 'Calzado', descripcion: null },
    stock_total: 4,
    created_at: '2026-03-01T00:00:00.000Z',
    variantes: [
      {
        id: 'v1',
        producto_id: 'p1',
        talle: '42',
        color: 'Negro',
        material: null,
        sku_variante: 'NK-01-42',
        stock_actual: 4,
      },
      {
        id: 'v2',
        producto_id: 'p1',
        talle: '40',
        color: 'negro',
        material: null,
        sku_variante: 'NK-01-40',
        stock_actual: 0,
      },
    ],
  },
  {
    id: 'p2',
    sku: 'AD-01',
    nombre: 'Adidas Court Classic',
    descripcion: 'Urbana',
    marca: 'Adidas',
    precio: 60000,
    garantia: null,
    uso_recomendado: 'Urbano',
    etiquetas: ['urbano'],
    imagen_url: null,
    categoria_id: 'cat-calzado',
    categoria: { id: 'cat-calzado', nombre: 'Calzado', descripcion: null },
    stock_total: 0,
    created_at: '2026-04-01T00:00:00.000Z',
    variantes: [
      {
        id: 'v3',
        producto_id: 'p2',
        talle: '40',
        color: 'Blanco',
        material: null,
        sku_variante: 'AD-01-40',
        stock_actual: 0,
      },
    ],
  },
  {
    id: 'p3',
    sku: 'PM-01',
    nombre: 'Puma Basket Pro',
    descripcion: 'Básquet',
    marca: 'Puma',
    precio: 150000,
    garantia: null,
    uso_recomendado: 'Basquet',
    etiquetas: ['basquet'],
    imagen_url: null,
    categoria_id: 'cat-accesorios',
    categoria: { id: 'cat-accesorios', nombre: 'Accesorios', descripcion: null },
    stock_total: 2,
    created_at: '2026-02-01T00:00:00.000Z',
    variantes: [
      {
        id: 'v4',
        producto_id: 'p3',
        talle: '43',
        color: 'Tornasol',
        material: null,
        sku_variante: 'PM-01-43',
        stock_actual: 2,
      },
    ],
  },
];

test('filterAndSortProducts aplica multi-selección y deja sin stock al final cuando onlyInStock es false', () => {
  const all = filterAndSortProducts(products, {
    ...DEFAULT_CATALOG_FILTERS,
    sort: 'price-asc',
  });
  assert.deepEqual(
    all.map((p) => p.id),
    ['p1', 'p3', 'p2'],
  );

  const multiBrand = filterAndSortProducts(products, {
    ...DEFAULT_CATALOG_FILTERS,
    marcas: ['Nike', 'Puma'],
    talles: ['42', '43'],
  });
  assert.deepEqual(
    multiBrand.map((p) => p.id),
    ['p1', 'p3'],
  );

  const priceFiltered = filterAndSortProducts(products, {
    ...DEFAULT_CATALOG_FILTERS,
    priceMin: 70000,
    priceMax: 120000,
  });
  assert.deepEqual(
    priceFiltered.map((p) => p.id),
    ['p1'],
  );

  const stockOnly = filterAndSortProducts(products, {
    ...DEFAULT_CATALOG_FILTERS,
    onlyInStock: true,
    talles: ['40'],
  });
  assert.equal(stockOnly.length, 0);
});

test('extractCatalogFacets deduplica colores/talles, marca stock por talle y resuelve colores desconocidos', () => {
  const facets = extractCatalogFacets(products);

  assert.deepEqual(facets.brands, ['Adidas', 'Nike', 'Puma']);
  assert.deepEqual(facets.priceBounds, { min: 60000, max: 150000 });

  const size40 = facets.sizes.find((s) => s.value === '40');
  const size42 = facets.sizes.find((s) => s.value === '42');
  assert.equal(size40?.inStock, false);
  assert.equal(size42?.inStock, true);

  assert.deepEqual(
    facets.colors.map((c) => c.key),
    ['blanco', 'negro', 'tornasol'],
  );

  const blackSwatch = resolveColorSwatch('Negro');
  assert.equal(blackSwatch.isMapped, true);
  assert.equal(blackSwatch.hex, '#141518');

  const splitSwatch = resolveColorSwatch('Negro/Rojo');
  assert.equal(splitSwatch.isMapped, true);
  assert.match(splitSwatch.background, /linear-gradient/);

  const unknownSwatch = resolveColorSwatch('Tornasol');
  assert.equal(unknownSwatch.isMapped, false);
  assert.equal(unknownSwatch.hex, null);
  assert.match(unknownSwatch.background, /conic-gradient/);
});

test('URL parse y serialize soportan filtros combinados, slugs de categoría y límites de precio reales', () => {
  const bounds = getCatalogPriceBounds(products);
  const urlSearch =
    '?vista=catalogo&categoria=calzado&talle=42&color=negro&precio=20000-80000&stock=1&orden=price-asc';

  assert.equal(hasCatalogParamsInSearch(urlSearch), true);
  const parsed = parseCatalogFiltersFromSearch(urlSearch, categories);

  assert.deepEqual(parsed.categoriaIds, ['cat-calzado']);
  assert.deepEqual(parsed.talles, ['42']);
  assert.deepEqual(parsed.colores, ['negro']);
  assert.equal(parsed.priceMin, 20000);
  assert.equal(parsed.priceMax, 80000);
  assert.equal(parsed.onlyInStock, true);
  assert.equal(parsed.sort, 'price-asc');
  assert.equal(countActiveFilters(parsed, bounds), 5);

  const serialized = serializeCatalogFiltersToSearch(parsed, {
    categories,
    priceBounds: bounds,
    includeCatalogView: true,
  });
  const reparsed = parseCatalogFiltersFromSearch(serialized, categories);
  assert.equal(areCatalogFiltersEqual(parsed, reparsed), true);

  const fullRangeFilters = {
    ...DEFAULT_CATALOG_FILTERS,
    priceMin: bounds.min,
    priceMax: bounds.max,
  };
  assert.equal(hasCustomPriceRange(fullRangeFilters, bounds), false);
  assert.equal(
    serializeCatalogFiltersToSearch(fullRangeFilters, {
      categories,
      priceBounds: bounds,
      includeCatalogView: true,
    }),
    '?vista=catalogo',
  );
});
