# Documentación del Proyecto - Taller de Integración 2026

Bienvenido al centro de documentación del proyecto **E-commerce**.

## Estructura de Documentación

* **[DR (Decision Records)](./DR/README.md):** Registros formales de decisiones de arquitectura y diseño técnico tomadas por el equipo.
  * [ADR-001: Selección del Stack Tecnológico (NestJS, React y PostgreSQL)](./DR/ADR-001-stack-tecnologico.md)
  * [ADR-002: Estrategia de Integración Continua (CI/CD) con GitHub Actions](./DR/ADR-002-estrategia-ci-cd.md)
* **[Diagramas](./diagramas/README.md):** Diagramas del sistema (Arquitectura general C4, Modelo Entidad-Relación y Diagrama de Clases UML).
  * [Diagrama de Clases del Dominio (Mermaid)](./diagramas/diagrama-de-clases.md)
* **[Guía de Pruebas — Checkout y Mercado Pago (PAY-01 a PAY-07)](./GUIA-PRUEBAS-PAGOS-MERCADOPAGO.md):** Instructivo paso a paso para configurar `.env`, probar en modo sandbox local o con credenciales de prueba de Mercado Pago, webhooks y checklist de QA.

---

## Stack Tecnológico

| Componente | Tecnología | Rol |
|---|---|---|
| **Backend** | [NestJS](https://nestjs.com/) | API REST modular, inyección de dependencias, validaciones y lógica de negocio. |
| **Frontend** | [React](https://react.dev/) + [Vite](https://vitejs.dev/) | Interfaz de usuario SPA responsiva y componentes reutilizables. |
| **Base de Datos** | [PostgreSQL](https://www.postgresql.org/) | Base de datos relacional transaccional (ACID) instalada localmente o en la nube. |
