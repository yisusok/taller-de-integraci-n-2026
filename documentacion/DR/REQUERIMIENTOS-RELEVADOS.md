# Requerimientos Relevados del Sistema — Proyecto Sneaker (DUP)

* **Fuente:** Propuesta Proyecto Final — Taller de Integración 2026 (FCyT — Sede Concepción del Uruguay)
* **Integrantes:** Arévalo Jesús, Schell Brian, Pérez Sofía
* **Priorización:** Metodología MoSCoW (`Must Have`, `Should Have`, `Could Have`, `Won't Have / Fuera de alcance`)

---

## 1. Requerimientos Funcionales (RF)

### Must Have (Imprescindibles)
* **RF-01 — Control de Stock por Eventos:** Prohibir estrictamente la modificación o edición libre de existencias. Toda alteración del inventario debe ejecutarse mediante eventos auditables e inmutables (ingresos de proveedores, ventas concretadas o extracciones manuales justificadas).
* **RF-02 — Gestión de Catálogo y Variaciones:** Permitir al Administrador de Ventas la creación, actualización y baja lógica de productos, incluyendo matriz de variaciones (talle, color, material), precios, costos unitarios, fichas técnicas y etiquetas de uso deportivo.
* **RF-03 — Carrito de Compras Dinámico:** Permitir al Cliente Registrado seleccionar artículos, modificar cantidades, persistir el carrito durante la sesión y validar continuamente las existencias contra el inventario real disponible.
* **RF-04 — Checkout e Integración con Pasarela de Pago:** Integrarse con **Mercado Pago (Checkout Pro)**, gestionando selección de domicilio, envío simulado, reserva temporal de stock durante la transacción y confirmación de pagos aprobados o rechazados mediante webhooks.
* **RF-05 — Autenticación, Gestión de Perfiles y Libreta de Direcciones:** Registro e inicio de sesión mediante credenciales locales cifradas o login social OAuth (Google), con libreta de hasta **3 domicilios de envío** por usuario.
* **RF-06 — Gestión Operativa del Despacho de Pedidos:** Panel de control para que el Administrador de Ventas actualice manualmente los estados operativos del pedido (`Confirmado`, `En Preparación`, `Despachado`, `Entregado`).
* **RF-07 — Emisión de Comprobante Digital No Fiscal:** Generar y permitir la visualización o descarga (impresión/PDF) de un comprobante digital no fiscal inmediatamente después de aprobarse la compra.

### Should Have (Deseables prioritarios)
* **RF-08 — Asistente Inteligente de Recomendación:** Cuestionario breve guiado sobre disciplina deportiva, tipo de superficie e intensidad para recomendar calzado con stock disponible.
* **RF-09 — Cupones de Descuento y Promociones:** Creación de cupones porcentuales con vigencia y topes de reintegro por parte del Administrador, y validación automática en el carrito.
* **RF-10 — Historial de Compras y Opción de Reordenar:** Consulta del historial de pedidos concretados, descarga de comprobantes y botón *"Repetir Compra"* para replicar ítems al carrito activo.
* **RF-11 — Administración de Proveedores:** ABM completo de proveedores vinculados a las órdenes de recepción de mercadería.
* **RF-12 — Exportación de Datos a Planillas Excel:** Descarga de reportes consolidados de existencias, movimientos de inventario y ventas en formato `.xlsx`.

### Could Have (Opcionales / Diferidos según capacidad)
* **RF-13 — Panel Estadístico e Indicadores de Gestión:** Gráficos analíticos de evolución de ventas, productos más vendidos y ranking de clientes.
* **RF-14 — Empaquetado en Combos y Kits Dinámicos:** Agrupación de productos complementarios ajustando disponibilidad al ítem de menor stock.
* **RF-15 — Lista de Favoritos:** Guardado de productos deseados para consulta posterior.

### Fuera de Alcance (Won't Have)
* **RF-16 — Tracking por API de Transporte:** Permanece fuera de alcance; se utiliza cálculo de envío simulado y despacho manual (`ADMIN-03`).
* **RF-17 — Facturación Electrónica AFIP:** Permanece fuera de alcance; se emite comprobante digital simple de carácter no fiscal (`PAY-07`).

---

## 2. Requerimientos No Funcionales (RNF)

* **RNF-01 — Responsividad Multidispositivo (Must Have):** Interfaz construida bajo enfoque **Mobile-First** adaptable a móviles, tablets y escritorio.
* **RNF-02 — Trazabilidad e Inmutabilidad del Ledger (Must Have):** Cada evento de inventario se almacena en una tabla de auditoría inalterable (`append-only`) con timestamp, usuario responsable y motivo obligatorio.
* **RNF-03 — Seguridad y Cifrado de Accesos (Must Have):** Contraseñas protegidas con hash seguro (`BCrypt`) y sesiones/rutas protegidas con tokens **JWT** y control de acceso por roles (RBAC).
* **RNF-04 — Rendimiento y Tiempos de Respuesta (Should Have):** Peticiones al catálogo y motor de búsqueda procesadas en menos de 2 segundos bajo carga normal.

---

## 3. Matriz de Trazabilidad (RF/RNF → Issues → Casos de Uso → ADRs)

| Código | Requerimiento | Prioridad | Issues | Caso de Uso | ADR Asociado |
|---|---|---|---|---|---|
| **RF-01** | Stock por eventos | Must | `STOCK-01..04`, `TEST-01` | CU-08 | [ADR-003](./ADR-003-gestion-stock-ledger.md) |
| **RF-02** | Catálogo y variaciones | Must | `CAT-01..04` | CU-01, CU-07 | [ADR-007](./ADR-007-catalogo-productos-variantes-categorias.md) |
| **RF-03** | Carrito de compras | Must | `CART-02` | CU-04 | — |
| **RF-04** | Checkout y pago (Mercado Pago) | Must | `PAY-01..06`, `TEST-02` | CU-05 | [ADR-009](./ADR-009-checkout-pro-mercado-pago-y-reservas.md) |
| **RF-05** | Autenticación, perfiles y direcciones | Must | `AUTH-01..06` | CU-03 | [ADR-004](./ADR-004-autenticacion-local-y-registro.md), [ADR-005](./ADR-005-middleware-proteccion-control-acceso.md), [ADR-006](./ADR-006-libreta-direcciones-envio.md) |
| **RF-06** | Gestión operativa de pedidos | Must | `ADMIN-03` | CU-09 | — |
| **RF-07** | Comprobante no fiscal | Must | `PAY-07` | CU-05 | [ADR-009](./ADR-009-checkout-pro-mercado-pago-y-reservas.md) |
| **RF-08** | Asistente inteligente | Should | `CAT-06`, `CAT-07`, `TEST-03` | CU-02 | — |
| **RF-09** | Cupones de descuento | Should | `ADMIN-05`, `CART-03` | CU-04 | — |
| **RF-10** | Historial y reordenar | Should | `POST-01` | CU-06 | — |
| **RF-11** | Proveedores | Should | `ADMIN-01`, `ADMIN-02` | CU-08 | — |
| **RF-12** | Exportación a Excel | Should | `ADMIN-04` | CU-10 | — |
| **RF-13..15** | Panel estadístico / Combos / Favoritos | Could | `CAT-05`, `CART-01` (diferidos) | CU-10 | — |
| **RNF-01** | Responsive y diseño visual | Must | `UI-01`, `TEST-04` | — | [ADR-008](./ADR-008-sistema-de-diseno-responsive-y-paleta.md) |
| **RNF-02, 03** | Trazabilidad stock y seguridad JWT | Must | `STOCK-01`, `TEST-01`, `AUTH-05` | — | [ADR-003](./ADR-003-gestion-stock-ledger.md), [ADR-005](./ADR-005-middleware-proteccion-control-acceso.md) |
| **RNF-04** | Rendimiento (< 2s) | Should | `CAT-03`, `TEST-04` | — | [ADR-007](./ADR-007-catalogo-productos-variantes-categorias.md) |

