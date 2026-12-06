import { resolveMediaUrl } from '../Catalog/api';
import type { Producto, Variante } from '../Catalog/api';
import {
  DEFAULT_CATALOG_FILTERS,
  filterAndSortProducts,
  productMatchesDiscipline,
} from './catalog/catalogFilters.ts';
import type { CatalogFilters, SortOption } from './catalog/catalogFilters.ts';
import heroSneaker from '../../assets/figma/hero-sneaker.png';
import sportRunning from '../../assets/figma/sport-running.png';
import sportFutbol from '../../assets/figma/sport-futbol.png';
import sportBasquet from '../../assets/figma/sport-basquet.png';
import sportTenis from '../../assets/figma/sport-tenis.png';
import sportTraining from '../../assets/figma/sport-training.png';
import sportLifestyle from '../../assets/figma/sport-lifestyle.png';
import productFallback1 from '../../assets/figma/product-fallback-1.png';
import productFallback2 from '../../assets/figma/product-fallback-2.png';
import productFallback3 from '../../assets/figma/product-fallback-3.png';
import bentoNuevo from '../../assets/figma/bento-nuevo.png';
import bentoTendencia from '../../assets/figma/bento-tendencia.png';
import bentoOferta1 from '../../assets/figma/bento-oferta-1.png';
import bentoOferta2 from '../../assets/figma/bento-oferta-2.png';
import brand1 from '../../assets/figma/brand-1.png';
import brand2 from '../../assets/figma/brand-2.png';
import brand3 from '../../assets/figma/brand-3.png';
import brand4 from '../../assets/figma/brand-4.png';
import brand5 from '../../assets/figma/brand-5.png';
import brand6 from '../../assets/figma/brand-6.png';
import iconUser from '../../assets/figma/icon-user.svg';
import iconCart from '../../assets/figma/icon-cart.svg';
import iconHeart from '../../assets/figma/icon-heart.svg';
import iconHeartOutline from '../../assets/figma/icon-heart-outline.svg';
import iconHeartActive from '../../assets/figma/icon-heart-active.svg';
import iconHeartWhite from '../../assets/figma/icon-heart-white.svg';
import iconSearch from '../../assets/figma/icon-search.svg';
import iconChevronDown from '../../assets/figma/icon-chevron-down.svg';
import iconShieldCheck from '../../assets/figma/icon-shield-check.svg';

export interface UserSession {
  id?: string;
  nombre: string;
  email: string;
  rol?: string;
  avatar?: string | null;
}

export type StoreView =
  | 'home'
  | 'catalog'
  | 'sports'
  | 'product'
  | 'favorites'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'reset-password'
  | 'account'
  | 'backoffice';

export {
  DEFAULT_CATALOG_FILTERS,
  filterAndSortProducts,
  productMatchesDiscipline,
};
export type { CatalogFilters, SortOption };

export interface CartItem {
  key: string;
  productId: string;
  variantId: string;
  nombre: string;
  marca: string;
  imagenUrl: string;
  precio: number;
  talle: string;
  color: string;
  quantity: number;
  maxStock: number;
}

export interface SportDiscipline {
  id: string;
  tag: string;
  name: string;
  shortName: string;
  description: string;
  image: string;
}

export interface BrandTile {
  name: string;
  image: string;
}

export const HERO_FALLBACK_IMAGE = heroSneaker;

export const PRODUCT_FALLBACKS = [
  productFallback1,
  productFallback2,
  productFallback3,
];

export const BENTO_FALLBACKS = {
  nuevo: bentoNuevo,
  tendencia: bentoTendencia,
  oferta1: bentoOferta1,
  oferta2: bentoOferta2,
};

export const ICONS = {
  user: iconUser,
  cart: iconCart,
  heart: iconHeart,
  heartOutline: iconHeartOutline,
  heartActive: iconHeartActive,
  heartWhite: iconHeartWhite,
  search: iconSearch,
  chevronDown: iconChevronDown,
  shieldCheck: iconShieldCheck,
};

export const SPORT_DISCIPLINES: SportDiscipline[] = [
  {
    id: 'running',
    tag: 'running',
    name: 'Running',
    shortName: 'Running',
    description:
      'Amortiguación reactiva y suelas diseñadas para asfalto, pista o fondos largos.',
    image: sportRunning,
  },
  {
    id: 'futbol',
    tag: 'futbol',
    name: 'Fútbol',
    shortName: 'Fútbol',
    description:
      'Botines con tracción precisa para césped natural, sintético o salón.',
    image: sportFutbol,
  },
  {
    id: 'basquet',
    tag: 'basquet',
    name: 'Básquet',
    shortName: 'Básquet',
    description:
      'Soporte lateral, estabilidad en el tobillo y respuesta explosiva en cancha.',
    image: sportBasquet,
  },
  {
    id: 'tenis',
    tag: 'tenis',
    name: 'Tenis / Padel',
    shortName: 'Tenis',
    description:
      'Refuerzos de puntera y agarre multidireccional para desplazamientos rápidos.',
    image: sportTenis,
  },
  {
    id: 'training',
    tag: 'training',
    name: 'Training / Gimnasio',
    shortName: 'Training',
    description:
      'Base firme y ventilación superior para circuitos funcionales y fuerza.',
    image: sportTraining,
  },
  {
    id: 'urbano',
    tag: 'urbano',
    name: 'Lifestyle / Urbano',
    shortName: 'Lifestyle',
    description:
      'Siluetas versátiles y confort diario para combinar con tu estilo.',
    image: sportLifestyle,
  },
];

export const BRAND_TILES: BrandTile[] = [
  { name: 'Nike', image: brand1 },
  { name: 'Adidas', image: brand2 },
  { name: 'Puma', image: brand3 },
  { name: 'New Balance', image: brand4 },
  { name: 'Under Armour', image: brand5 },
  { name: 'Asics', image: brand6 },
];

export const getProductImage = (product: Producto, index = 0): string => {
  const custom = resolveMediaUrl(product.imagen_url) ?? resolveMediaUrl(product.imagenes?.[0]);
  if (custom) {
    return custom;
  }
  const safeIndex = Math.abs(index) % PRODUCT_FALLBACKS.length;
  return PRODUCT_FALLBACKS[safeIndex];
};

export const getProductGallery = (product: Producto): string[] => {
  const candidates = [
    ...(product.imagen_url ? [product.imagen_url] : []),
    ...(product.imagenes ?? []),
  ];
  const resolved: string[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const url = resolveMediaUrl(item);
    if (url && !seen.has(url)) {
      seen.add(url);
      resolved.push(url);
    }
  }
  return resolved.length > 0 ? resolved : [getProductImage(product)];
};

export const getDefaultAvailableVariant = (
  product: Producto,
): Variante | undefined => {
  if (!product.variantes.length) {
    return undefined;
  }
  return (
    product.variantes.find((variant) => variant.stock_actual > 0) ??
    product.variantes[0]
  );
};
