# Nota

**Qué decidí.** Agregué `save(day)` al puerto `AccountDayRepository`; en memoria guarda una copia del día, como una
base de datos. El cierre vive en `AccountDay.close(reportedClosing: Money)`: rechaza un día cerrado (`DAY_CLOSED`,
ya existía) y un saldo en otra moneda (`CURRENCY_MISMATCH`), y si no cuadra lanza `CLOSING_MISMATCH` sin cambiar
el estado.

**URL, método y respuesta.** `POST /v1/account-days/{accountNumber}/{date}/closings` con `reportedClosingInCents`
y `currency`: cerrar crea un cierre (regla 8 de AGENTS.md), y un `PATCH` del día exigiría enviar el saldo del
banco, que no es un campo del día. Responde 201 sin cuerpo, como las otras creaciones; el estado se lee con `GET`.
Si no cuadra, 400 con la diferencia.

**Supuestos.** La diferencia va en centavos: la regla 4 no admite decimales en lo que sale de la API. Solo se
guarda el estado, no el saldo del banco, que llega por el endpoint; quién lo envía queda fuera de la prueba.

**Pantalla.** Vertical Slicing en `features/movements`; lo que decide es TypeScript puro, probado sin renderizar.
Cada estado es una unión discriminada: la lista está cargando, con error, vacía o con movimientos, y el envío, sin
enviar, enviando o con el error de la API. `MovementsTable` y `MovementForm` solo reciben props, sobre un kit
propio de shadcn/ui. Tras agregar se relee el día. Los soles (punto, hasta dos decimales) pasan a centavos sobre el
texto; sin `id`, la posición identifica cada movimiento. El formulario valida lo que la API rechazaría con 422,
porque ese 422 no trae `{ code, message, details }`.

**Qué no hice.** No agregué un `id` a `Movement` ni extraje la validación de `DAY_CLOSED` que repiten
`addMovement` y `close`, para no tocar `addMovement`. La pantalla no abre ni cierra días ni muestra saldos.
`eslint.config.mjs` cita un `docs/architecture.md` que no existe.

**Cómo usé la IA.** Con Claude Code dividí el desarrollo en etapas (persistencia; cierre por dominio, caso de uso
y endpoint), cada una con su planificación previa: discutimos el diseño, generó código y pruebas, y verificamos lint y
build. Elegí yo la URL, el método, la respuesta y el formato de la diferencia entre sus opciones; revisé cada
cambio y le pedí explicar los métodos más complejos que creó.
