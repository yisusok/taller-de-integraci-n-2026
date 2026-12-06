import { request, resolveMediaUrl } from '../Stock/api';
import { PRODUCT_FALLBACKS } from './storefront.types';
import type { CartItem } from './storefront.types';

export interface BackendCartItem {
  id: string;
  variante_id: string;
  producto_id: string;
  nombre: string;
  marca: string;
  sku_variante: string;
  talle: string;
  color: string;
  imagen_url: string | null;
  imagenes: string[];
  precio: number;
  cantidad: number;
  stock_actual: number;
  activo: boolean;
  disponible: boolean;
  subtotal_item: number;
}

export interface BackendCartView {
  id: string;
  items: BackendCartItem[];
  total_items: number;
  subtotal: number;
  has_stock_issues: boolean;
}

export interface CartStockIssue {
  variante_id: string;
  nombre: string;
  talle: string;
  color: string;
  solicitado: number;
  disponible: number;
  motivo: string;
}

export interface CartValidationResult {
  valid: boolean;
  empty: boolean;
  issues: CartStockIssue[];
  cart: BackendCartView;
}

export function mapCartViewToItems(cart: BackendCartView): CartItem[] {
  return cart.items.map((item, idx) => ({
    key: item.variante_id,
    productId: item.producto_id,
    variantId: item.variante_id,
    nombre: item.nombre,
    marca: item.marca,
    imagenUrl:
      resolveMediaUrl(item.imagen_url) ??
      resolveMediaUrl(item.imagenes?.[0]) ??
      PRODUCT_FALLBACKS[idx % PRODUCT_FALLBACKS.length],
    precio: Number(item.precio),
    talle: item.talle,
    color: item.color,
    quantity: item.cantidad,
    maxStock: item.stock_actual,
    activo: item.activo,
    disponible: item.disponible,
  }));
}

export const cartApi = {
  getCart(): Promise<BackendCartView> {
    return request<BackendCartView>('/cart');
  },

  addItem(varianteId: string, cantidad: number): Promise<BackendCartView> {
    return request<BackendCartView>('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ variante_id: varianteId, cantidad }),
    });
  },

  updateItemQuantity(
    varianteId: string,
    cantidad: number,
  ): Promise<BackendCartView> {
    return request<BackendCartView>(`/cart/items/${varianteId}`, {
      method: 'PATCH',
      body: JSON.stringify({ cantidad }),
    });
  },

  removeItem(varianteId: string): Promise<BackendCartView> {
    return request<BackendCartView>(`/cart/items/${varianteId}`, {
      method: 'DELETE',
    });
  },

  clearCart(): Promise<BackendCartView> {
    return request<BackendCartView>('/cart', {
      method: 'DELETE',
    });
  },

  validateCart(): Promise<CartValidationResult> {
    return request<CartValidationResult>('/cart/validate', {
      method: 'POST',
    });
  },
};
