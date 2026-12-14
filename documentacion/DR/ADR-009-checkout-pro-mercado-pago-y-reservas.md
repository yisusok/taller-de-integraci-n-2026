# ADR-009: Checkout, Envío Simulado, Reserva Temporal de Stock e Integración Checkout Pro de Mercado Pago (PAY-01 a PAY-07)

* **Fecha:** 2026-12-14
* **Estado:** Aceptado
* **Autores / Decisores:** Equipo de Ingeniería Sneackers

---

## 1. Contexto

El flujo de compra de **Sneackers** requiere cubrir de extremo a extremo la transición desde el carrito de compras hasta el pago confirmado y la emisión de comprobante:
1. Selección/edición de domicilio guardado del cliente (`PAY-01`).
2. Cálculo determinista de envío simulado **Andreani** por código postal y bonificación por monto mínimo (`PAY-02`).
3. Bloqueo temporal de unidades por 15 minutos durante la transacción para evitar sobreventa (`PAY-03`).
4. Generación de preferencia de pago con el SDK oficial `mercadopago` (**Checkout Pro**) y URLs de retorno (`PAY-04`).
5. Recepción segura de Webhook/IPN con validación HMAC-SHA256 e impacto idempotente en el libro mayor `stock_movements` (`PAY-05`).
6. Liberación automática de reservas y retorno al carrito ante pagos rechazados (`PAY-06`).
7. Emisión de comprobante HTML imprimible/descargable con leyenda legal de documento no fiscal (`PAY-07`).

---

## 2. Decisiones Técnicas

* **Modelo relacional (`orders`, `order_items`, `stock_reservations`):**
  * `Order` almacena un snapshot inmutable de la dirección de entrega (`shipping_address_snapshot`), el método y costo de envío, totales calculados en servidor (nunca desde el cliente), metadatos de Mercado Pago (`mp_preference_id`, `mp_payment_id`, `mp_payment_status`) y `reservation_expires_at`.
  * `StockReservation` bloquea unidades por `15 minutos` bajo `pg_advisory_xact_lock` por variante, restando reservas activas no expiradas del saldo calculado en `StockService`.
* **Envío simulado Andreani (`ShippingService`):**
  * Umbral de envío gratis: `$120.000 ARS`.
  * Tarifas por rango de código postal argentino (AMBA `$6.500`, Centro/Litoral `$8.200`, Norte/Cuyo `$9.800`, Patagonia `$12.500`).
* **Integración Checkout Pro (`MercadoPagoService`):**
  * Utiliza `MercadoPagoConfig`, `Preference` y `Payment` del SDK oficial `mercadopago`.
  * Si `MP_ACCESS_TOKEN` no está definido en desarrollo local, habilita un **modo sandbox local** que permite simular respuestas `approved`, `rejected` y `pending` sobre el pedido real reservado.
* **Idempotencia y Seguridad en Webhook (`POST /api/payments/webhook`):**
  * Verifica firma `x-signature` con `MP_WEBHOOK_SECRET` cuando está configurado.
  * Consulta el estado real del pago en Mercado Pago y, si `status === 'approved'`, registra `TipoMovimiento.VENTA` en `StockService` y marca la reserva como `CONSUMED` una sola vez (si el pedido ya es `PAID`, no duplica movimientos).
* **Comprobante No Fiscal (`GET /api/payments/orders/:id/receipt`):**
  * Genera HTML limpio apto para impresión/PDF con código `SNK-YYYYMMDD-XXXXXX`, detalle de ítems, envío, totales y leyenda obligatoria *"DOCUMENTO NO VÁLIDO COMO FACTURA"*.

