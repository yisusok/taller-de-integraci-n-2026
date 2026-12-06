import { useEffect } from 'react';
import { formatArs } from '../Catalog/api';
import type { CartStockIssue } from './cart.api';
import type { CartItem } from './storefront.types';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  loading?: boolean;
  syncing?: boolean;
  validationIssues?: CartStockIssue[];
  validationMessage?: string | null;
  onClose: () => void;
  onUpdateQuantity: (key: string, nextQty: number) => Promise<void> | void;
  onRemoveItem: (key: string) => Promise<void> | void;
  onClearCart?: () => Promise<void> | void;
  onValidateCheckout?: () => Promise<void> | void;
  onContinueShopping: () => void;
}

export function CartDrawer({
  open,
  items,
  loading = false,
  syncing = false,
  validationIssues = [],
  validationMessage = null,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onValidateCheckout,
  onContinueShopping,
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.precio * item.quantity,
    0,
  );
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasStockConflict = items.some(
    (item) =>
      item.activo === false ||
      item.maxStock <= 0 ||
      item.quantity > item.maxStock,
  );

  return (
    <div className="sf-drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="sf-drawer sf-drawer--right"
        role="dialog"
        aria-modal="true"
        aria-label="Carrito de compras"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sf-drawer__header">
          <div>
            <p className="sf-eyebrow">MI COMPRA</p>
            <h2 className="sf-drawer__title">CARRITO ({totalUnits})</h2>
          </div>
          <button
            type="button"
            className="sf-drawer__close"
            onClick={onClose}
            aria-label="Cerrar carrito"
          >
            ✕
          </button>
        </div>

        <div className="sf-cart-body">
          {loading ? (
            <div className="sf-cart-empty">
              <p>Sincronizando tu carrito…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="sf-cart-empty">
              <p>Tu carrito todavía está vacío.</p>
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                onClick={() => {
                  onClose();
                  onContinueShopping();
                }}
              >
                EXPLORAR CATÁLOGO
              </button>
            </div>
          ) : (
            <>
              {(validationMessage || validationIssues.length > 0 || hasStockConflict) && (
                <div
                  className={`sf-cart-alert ${
                    validationIssues.length > 0 || hasStockConflict
                      ? 'sf-cart-alert--warn'
                      : 'sf-cart-alert--ok'
                  }`}
                  role="status"
                >
                  {validationMessage && <p>{validationMessage}</p>}
                  {validationIssues.length > 0 ? (
                    <ul className="sf-cart-alert__list">
                      {validationIssues.map((issue) => (
                        <li key={issue.variante_id}>
                          <strong>{issue.nombre}</strong> ({issue.talle} ·{' '}
                          {issue.color}): {issue.motivo}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    hasStockConflict &&
                    !validationMessage && (
                      <p>
                        Uno o más productos cambiaron de disponibilidad desde que los agregaste. Ajustá o quitá los ítems marcados antes de confirmar tu compra.
                      </p>
                    )
                  )}
                </div>
              )}

              <ul className="sf-cart-list">
                {items.map((item) => {
                  const unavailable = item.activo === false || item.maxStock <= 0;
                  const exceedsStock = item.quantity > item.maxStock;
                  return (
                    <li key={item.key} className="sf-cart-item">
                      <img
                        src={item.imagenUrl}
                        alt={item.nombre}
                        className="sf-cart-item__img"
                      />
                      <div className="sf-cart-item__info">
                        <span className="sf-cart-item__brand">{item.marca}</span>
                        <strong className="sf-cart-item__name">
                          {item.nombre}
                        </strong>
                        <span className="sf-cart-item__variant">
                          Talle AR {item.talle} · {item.color}
                        </span>
                        <span className="sf-cart-item__price">
                          {formatArs(item.precio)}
                        </span>

                        {unavailable ? (
                          <span className="sf-cart-item__warning">
                            Sin stock disponible actualmente
                          </span>
                        ) : exceedsStock ? (
                          <span className="sf-cart-item__warning">
                            Stock actualizado: quedan {item.maxStock} u.
                          </span>
                        ) : null}

                        <div className="sf-cart-item__controls">
                          <div className="sf-stepper sf-stepper--sm">
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateQuantity(
                                  item.key,
                                  Math.min(item.quantity - 1, Math.max(1, item.maxStock)),
                                )
                              }
                              disabled={syncing || item.quantity <= 1}
                              aria-label="Disminuir cantidad"
                            >
                              −
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateQuantity(item.key, item.quantity + 1)
                              }
                              disabled={
                                syncing ||
                                unavailable ||
                                item.quantity >= item.maxStock
                              }
                              aria-label="Aumentar cantidad"
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="sf-text-link sf-text-link--danger"
                            disabled={syncing}
                            onClick={() => void onRemoveItem(item.key)}
                          >
                            Quitar
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="sf-cart-footer">
            <div className="sf-cart-subtotal">
              <span>Subtotal</span>
              <strong>{formatArs(subtotal)}</strong>
            </div>
            {onValidateCheckout && (
              <button
                type="button"
                className="sf-btn sf-btn--primary sf-btn--block"
                disabled={syncing || loading}
                onClick={() => void onValidateCheckout()}
              >
                {syncing ? 'VERIFICANDO STOCK…' : 'VALIDAR STOCK Y CONTINUAR'}
              </button>
            )}
            <p className="sf-cart-note">
              El pago con Mercado Pago y selección de domicilio se conectará en el flujo de checkout.
            </p>
            <div className="sf-cart-footer__actions">
              <button
                type="button"
                className="sf-btn sf-btn--outline sf-btn--block"
                onClick={() => {
                  onClose();
                  onContinueShopping();
                }}
              >
                SEGUIR COMPRANDO
              </button>
              {onClearCart && (
                <button
                  type="button"
                  className="sf-text-link sf-text-link--danger"
                  disabled={syncing || loading}
                  onClick={() => void onClearCart()}
                >
                  Vaciar carrito
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
