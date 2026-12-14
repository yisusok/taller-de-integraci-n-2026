# ADR-009: Checkout, Envío Simulado, Reserva Temporal de Stock e Integración Checkout Pro de Mercado Pago (PAY-01 a PAY-07)

* **Fecha:** 2026-12-14
* **Estado:** Aceptado
* **Autores / Decisores:** Equipo de Ingeniería Sneackers (Arévalo, Schell, Pérez)

---

## 1. Contexto y Planteamiento del Problema

Según la Propuesta DUP del proyecto (**RF-04**, **RF-07** y **CU-05**), el flujo de compra de **Sneackers** debe cubrir de extremo a extremo la transición desde el carrito hasta el pago confirmado y la emisión de comprobante:
1. Selección o edición de domicilio guardado del cliente desde su libreta de hasta 3 direcciones (`PAY-01`).
2. Cálculo determinista de costo de envío simulado por código postal y bonificación por monto mínimo, sin integración externa con APIs de transporte (`PAY-02`; RF-16 tracking por API queda fuera de alcance).
3. Bloqueo temporal de unidades por 15 minutos durante la transacción para evitar sobreventa concurrente (`PAY-03`).
4. Generación de preferencia de pago con el SDK oficial `mercadopago` (**Checkout Pro**) y URLs de retorno (`PAY-04`).
5. Recepción segura de Webhook/IPN con validación HMAC-SHA256 e impacto idempotente del evento `VENTA` en el libro mayor `stock_movements` (`PAY-05`).
6. Liberación automática de reservas y retorno al carrito ante pagos rechazados (`PAY-06`).
7. Emisión de comprobante digital simple de carácter no fiscal imprimible/descargable en PDF (`PAY-07`; RF-17 facturación AFIP queda fuera de alcance).

---

## 2. Opciones Consideradas

* **Opción 1: Descontar stock al iniciar el checkout y reintegrarlo si falla el pago.**
  * *Desventaja:* Contamina el libro mayor inmutable (`stock_movements`, ADR-003) con movimientos ficticios de ventas no concretadas y reintegros por carritos abandonados.
* **Opción 2: Tabla dedicada de reservas temporales (`stock_reservations`) con TTL de 15 minutos + evento `VENTA` en el ledger solo al confirmar el pago (Elegida).**
  * *Ventaja:* Mantiene `stock_movements` 100% limpio y auditable (solo refleja ventas realmente pagadas), bloquea concurrencia mediante `pg_advisory_xact_lock`, y permite liberar reservas expiradas o rechazadas sin ensuciar el historial contable.
* **Opción 3: Integrar Checkout API (formulario de tarjeta propio) y API de Andreani en producción.**
  * *Desventaja:* Incrementa alcance PCI-DSS y depende de contratos comerciales con logística externa, excediendo el alcance definido en la Propuesta DUP (Checkout Pro + envío simulado).

---

## 3. Decisión Adoptada

* **Modelo relacional (`orders`, `order_items`, `stock_reservations`):**
  * `Order` almacena un snapshot inmutable de la dirección de entrega (`shipping_address_snapshot`), el método y costo de envío, totales calculados en servidor (nunca desde el cliente), metadatos de Mercado Pago (`mp_preference_id`, `mp_payment_id`, `mp_payment_status`) y `reservation_expires_at`.
  * `StockReservation` bloquea unidades por `15 minutos` bajo `pg_advisory_xact_lock` por variante, restando reservas activas no expiradas del saldo calculado en `StockService`.
* **Envío simulado Andreani (`ShippingService`):**
  * Umbral de envío gratis: `$120.000 ARS`.
  * Tarifas por rango de código postal argentino (AMBA `$6.500`, Centro/Litoral `$8.200`, Norte/Cuyo `$9.800`, Patagonia `$12.500`), sin integración de pago ni tracking con logística externa (despacho manual vía `ADMIN-03`).
* **Integración Checkout Pro (`MercadoPagoService`):**
  * Utiliza `MercadoPagoConfig`, `Preference` y `Payment` del SDK oficial `mercadopago`.
  * Si `MP_ACCESS_TOKEN` no está definido en desarrollo local, habilita un **modo sandbox local** que permite simular respuestas `approved`, `rejected` y `pending` sobre el pedido real reservado.
* **Idempotencia y Seguridad en Webhook (`POST /api/payments/webhook`):**
  * Verifica firma `x-signature` con `MP_WEBHOOK_SECRET` cuando está configurado.
  * Consulta el estado real del pago en Mercado Pago y, si `status === 'approved'`, registra `TipoMovimiento.VENTA` en `StockService` y marca la reserva como `CONSUMED` una sola vez (si el pedido ya es `PAID`, no duplica movimientos).
* **Comprobante No Fiscal (`GET /api/payments/orders/:id/receipt`):**
  * Genera HTML limpio apto para impresión/PDF con código `SNK-YYYYMMDD-XXXXXX`, detalle de ítems, envío, totales y leyenda obligatoria *"DOCUMENTO NO VÁLIDO COMO FACTURA"*.

---

## 4. Consecuencias

* **Positivas:**
  * Cumple estrictamente **RF-04**, **RF-07** y **CU-05** manteniendo intacta la inmutabilidad del ledger de stock (`ADR-003`).
  * Permite a cualquier integrante del equipo probar todo el flujo en local con o sin credenciales de Mercado Pago (ver [Guía de Pruebas](../GUIA-PRUEBAS-PAGOS-MERCADOPAGO.md)).
  * Deja las entidades `orders` y `order_items` listas para ser consumidas por `ADMIN-03` (gestión de despacho), `ADMIN-04` (exportación Excel) y `POST-01` (historial y repetir compra).
* **Negativas / Riesgos:**
  * En entorno local sin túnel HTTPS (`ngrok`), Mercado Pago no puede invocar `POST /api/payments/webhook`; se mitiga procesando también el retorno `POST /api/payments/orders/:id/confirm-return` de forma idempotente.
  * Las reservas expiradas se limpian de forma perezosa (*lazy expiration*) antes de cada reserva/consulta; en producción a gran escala convendría sumar un cron job periódico.
