# 🎬 Sistema Web de Gestión y Venta de Entradas para Cine (Programación IV - 2026 C2)

Aplicación web para la gestión integral de un cine. Permite consultar la cartelera, elegir funciones y butacas, comprar entradas, adquirir productos del Candy Bar, acumular puntos y administrar la operación del complejo desde un panel protegido.

## 📌 Descripción del Proyecto

Gestión Cine centraliza la experiencia del cliente y las tareas administrativas del cine en una aplicación Angular conectada a Supabase.

El flujo principal de venta comprende:

1. Consulta de películas, detalles y funciones disponibles.
2. Selección de horario y mapa interactivo de butacas.
3. Bloqueo temporal de asientos para evitar ventas simultáneas.
4. Checkout con datos del comprador, entradas, productos del Candy Bar, cupones y puntos.
5. Confirmación de la compra, generación del código QR y registro de la venta.

También incluye:

- Cartelera, películas en estreno y próximas funciones.
- Selección visual de asientos estándar, adaptados y VIP.
- Catálogo de productos y combos del Candy Bar.
- Sistema de fidelización con puntos y crédito del usuario.
- Perfil de cliente e historial de compras.
- Validación de tickets mediante código QR para administradores y empleados.
- Panel administrativo para películas, funciones, salas, productos, combos, cupones y puntos.
- Dashboard con indicadores, rankings, reportes, auditoría y accesos rápidos configurables.

## 🏗️ Arquitectura de la Aplicación

### Frontend

El frontend está construido con Angular 22 utilizando componentes standalone, rutas, signals y servicios inyectables.

La estructura principal es:

```text
src/
├── app/
│   ├── core/
│   │   ├── guards/       # Protección de autenticación y roles
│   │   ├── models/       # Interfaces TypeScript del dominio
│   │   └── services/     # Acceso a Supabase y reglas de negocio
│   ├── features/         # Módulos funcionales de la aplicación
│   ├── layout/           # Header y footer compartidos
│   └── shared/           # Componentes, directivas y utilidades reutilizables
├── environments/         # Configuración del entorno
├── main.ts               # Punto de entrada
└── styles.css            # Estilos globales
```

Las funcionalidades se separan por dominio:

- `peliculas` y `cartelera`: catálogo, detalles y próximas películas.
- `compras`: horarios, selección de butacas, checkout y confirmación.
- `candy-bar`: productos, combos y checkout de productos.
- `perfil`: datos personales, compras, puntos y crédito.
- `admin`: dashboard, gestión de catálogo, salas, promociones, reportes y auditoría.
- `empleado`: validación de tickets mediante QR.

Los componentes se ocupan principalmente de la presentación y la interacción. Los servicios de `core/services` encapsulan las consultas, mutaciones y llamadas RPC a Supabase. Los modelos de `core/models` mantienen contratos tipados entre la interfaz y los datos.

#### Manejo de estado

La aplicación utiliza `signal` para representar estados reactivos como usuario, sesión, cargas, errores, películas, funciones, butacas, bloqueos, carrito e indicadores. Los valores derivados, como totales, rankings filtrados y butacas seleccionadas, se calculan con `computed`.

#### Navegación y guards

Las rutas están definidas en `src/app/app.routes.ts`:

- Las películas, cartelera, registro e inicio de sesión son rutas públicas.
- `/perfil` requiere una sesión válida mediante `authGuard`.
- `/admin` requiere autenticación y el rol `admin` mediante `roleGuard`.
- `/empleado/validar-qr` acepta los roles `admin` y `empleado`.

El guard de autenticación consulta el usuario actual en Supabase Auth. El guard de rol consulta el rol almacenado en la tabla `perfiles` y redirige a una zona pública si el usuario no tiene permisos.

### Backend y base de datos

El backend utiliza Supabase como plataforma integrada:

- **Supabase Auth:** registro, inicio de sesión, cierre de sesión y persistencia de sesión.
- **PostgreSQL:** películas, funciones, salas, butacas, compras, órdenes, ventas, perfiles, promociones y productos.
- **Row Level Security (RLS):** políticas de acceso por operación y rol.
- **Supabase Storage:** almacenamiento de afiches, imágenes de productos e íconos cuando los recursos se gestionan desde Storage.
- **Supabase Realtime:** sincronización de bloqueos de butacas entre usuarios y pestañas.
- **Funciones RPC:** confirmación atómica de las butacas antes de cerrar una compra.

El cliente de Supabase se centraliza en `core/services/supabase.ts`, evitando crear clientes independientes en cada componente.

### PWA y almacenamiento local

La interfaz es responsive y puede utilizarse desde navegadores móviles y de escritorio. La sesión de Supabase se persiste en `sessionStorage` con una identidad por pestaña, y el carrito y la orden pendiente se mantienen localmente durante el flujo de compra.

El proyecto actual no incluye todavía un `manifest.webmanifest` ni un service worker configurado en `angular.json`. Por lo tanto, actualmente funciona como una aplicación web responsive. Para completar la estrategia PWA se debe:

1. Agregar `@angular/service-worker`.
2. Ejecutar `ng add @angular/pwa`.
3. Configurar `manifest.webmanifest`, íconos y `ngsw-config.json`.
4. Probar la instalación y el comportamiento offline mediante HTTPS.

Supabase Realtime y las operaciones de compra requieren conexión, por lo que el modo offline debe limitarse a recursos estáticos y estados no críticos.

## 💡 Decisiones Técnicas y de Diseño

### Angular + Supabase

Se eligió Angular porque ofrece una arquitectura estructurada para una aplicación con múltiples áreas, formularios, rutas protegidas y componentes reutilizables. Sus servicios, inyección de dependencias, signals y router permiten separar presentación, estado y acceso a datos.

Supabase permite resolver autenticación, base de datos PostgreSQL, RLS, Storage y Realtime sin construir un backend REST independiente. Esto reduce infraestructura y mantiene las reglas críticas cerca de los datos.

### Modelo de salas y butacas

Cada sala nueva genera automáticamente **518 butacas**:

- Filas `A-I` y `L-Q`: 15 filas estándar, con bloques `4-20-4`, 28 butacas por fila.
- Fila adaptada `J-K`: se almacena como `J` porque la columna de fila admite hasta dos caracteres; visualmente se muestra como `J-K`, con bloques `2-10-2`, 14 butacas.
- Filas `R`, `S` y `T`: 3 filas VIP, con bloques `4-20-4`, 28 butacas por fila.

El cálculo total es:

```text
(15 filas estándar + 3 filas VIP) × 28 + 14 adaptadas = 518 butacas
```

Cada butaca conserva su fila, columna, número de asiento y tipo. El tipo permite aplicar estilos visuales y reglas comerciales sin depender únicamente del nombre de la fila.

### Disponibilidad en tiempo real

Cuando un cliente selecciona una butaca, se registra un bloqueo temporal en `butacas_ocupadas` con la función, la butaca, el usuario, un identificador de sesión de pestaña y una fecha de vencimiento de cinco minutos.

Supabase Realtime informa altas, modificaciones y eliminaciones de bloqueos. De esta forma, otros usuarios ven inmediatamente que un asiento está reservado temporalmente. Al confirmar, la RPC `confirmar_butacas_compra` comprueba que los asientos sigan perteneciendo a la sesión actual y los confirma de forma segura.

### Reglas de precio

El precio base pertenece a la función. Las butacas VIP de las filas `R`, `S` y `T`, o con `tipo = 'vip'`, se calculan con un recargo del 50%:

```text
precio VIP = precio base de la función × 1.5
precio estándar/adaptado = precio base de la función
```

La misma regla se utiliza en la selección de butacas y en el checkout para evitar diferencias entre la vista previa y el total final.

### Decisiones de UX/UI

- Se utilizan botones de horarios para seleccionar directamente una función, evitando pickers de fecha innecesarios.
- El mapa de butacas divide cada fila en tres bloques para representar la distribución física de la sala.
- La fila adaptada y las filas VIP tienen estilos diferenciados para facilitar su identificación.
- El checkout separa entradas, datos del comprador y Candy Bar para evitar un formulario largo.
- Las áreas administrativas utilizan tablas, formularios y acciones directas para facilitar tareas repetitivas.
- Los indicadores del dashboard se agrupan por KPI, rankings y accesos rápidos configurables.

### Seguridad con RLS

Los guards protegen la navegación del frontend, pero no reemplazan la seguridad del backend. Las tablas de Supabase deben tener RLS habilitado y políticas específicas para lectura pública, datos propios del usuario, operaciones administrativas, bloqueos de butacas y confirmación de órdenes.

La clave utilizada en el frontend debe ser la clave pública de Supabase. Nunca se debe incluir una `service_role key` en Angular ni en otro código que llegue al navegador.

## 🚀 Instrucciones de Despliegue y Ejecución Local

### Prerrequisitos

- Node.js compatible con Angular 22. Se recomienda una versión LTS reciente.
- npm 11 o compatible.
- Angular CLI 22, instalado globalmente o ejecutado mediante `npx`.
- Cuenta activa en Supabase.
- Proyecto Supabase con tablas, relaciones, funciones RPC, Storage y políticas RLS configuradas.

### Pasos para ejecución local

1. Clonar el repositorio:

   ```bash
   git clone <URL_REPOSITORIO>
   cd gestionCine
   ```

2. Instalar dependencias:

   ```bash
   npm install
   ```

3. Configurar Supabase en `src/environments/environment.ts`:

   ```ts
   export const environment = {
     production: false,
     supabaseUrl: 'https://TU-PROYECTO.supabase.co',
     supabaseAnonKey: 'TU_CLAVE_PUBLICABLE',
   };
   ```

   La `anon key` o publishable key puede utilizarse en el cliente siempre que las políticas RLS estén correctamente configuradas. No se debe colocar una clave secreta de servidor.

4. Levantar el servidor local:

   ```bash
   npm start
   ```

   También puede utilizarse `npx ng serve`.

5. Abrir `http://localhost:4200`.

### Scripts disponibles

| Comando | Función |
| --- | --- |
| `npm start` | Inicia el servidor de desarrollo. |
| `npm run build` | Genera el build de producción en `dist/gestionCine`. |
| `npm run watch` | Compila en modo desarrollo y observa cambios. |
| `npm test` | Ejecuta la configuración Angular/Vitest. Actualmente requiere archivos `*.spec.ts` o `*.test.ts`. |

## 🗄️ Configuración mínima de Supabase

Antes de utilizar la aplicación se deben crear o configurar las entidades principales:

- `perfiles` para roles y datos del usuario.
- `peliculas` y `funciones` para cartelera y horarios.
- `salas` y `butacas` para la estructura física.
- `butacas_ocupadas` para bloqueos temporales.
- `ordenes`, `ventas` y datos relacionados con compras.
- Productos, combos, cupones, puntos y accesos rápidos.
- La función RPC `confirmar_butacas_compra`.

Para una sala nueva, la tabla `salas` debe incluir al menos:

```sql
id serial primary key,
nombre text not null,
capacidad_total integer not null,
activa boolean not null default true
```

La tabla `butacas` debe permitir insertar las 518 butacas generadas y relacionarlas con `salas.id`. Las políticas RLS deben permitir únicamente las operaciones necesarias para cada rol.

## 🌐 Producción y Despliegue

### Build de producción

```bash
npm run build
```

El resultado se genera en `dist/gestionCine/`. Ese directorio puede publicarse en Firebase Hosting, Netlify, Vercel, GitHub Pages o un servidor web estático. La plataforma debe configurarse para devolver `index.html` cuando se accede directamente a una ruta interna de Angular.

### Variables de producción

Para producción se debe utilizar una configuración de entorno con la URL pública y la clave pública de Supabase, políticas RLS revisadas y el dominio autorizado en Supabase Auth.

### URL pública del sitio

**URL Pública del Sitio:** [AQUÍ_TU_URL_PUBLIC]

## 🧪 Estado de validación

- `npm run build`: compilación correcta.
- `npm test`: la configuración existe, pero actualmente no hay archivos de prueba `*.spec.ts` o `*.test.ts`.
- El build puede mostrar advertencias de presupuesto CSS o dependencias CommonJS sin impedir la generación de la aplicación.

## 📁 Referencias rápidas para revisar el código

- [`src/app/app.routes.ts`](src/app/app.routes.ts): rutas y permisos.
- [`src/app/core/services/supabase.ts`](src/app/core/services/supabase.ts): cliente central de Supabase.
- [`src/app/core/services/auth.ts`](src/app/core/services/auth.ts): sesión, registro y roles.
- [`src/app/core/services/butaca.ts`](src/app/core/services/butaca.ts): disponibilidad, bloqueos y Realtime.
- [`src/app/core/services/sala.ts`](src/app/core/services/sala.ts): generación de las 518 butacas.
- [`src/app/features/compras/seleccion-butacas/seleccion-butacas.ts`](src/app/features/compras/seleccion-butacas/seleccion-butacas.ts): mapa, selección y precio VIP.
- [`src/app/features/compras/checkout/checkout.ts`](src/app/features/compras/checkout/checkout.ts): confirmación de entradas y Candy Bar.
- [`src/app/features/admin/dashboard/dashboard.ts`](src/app/features/admin/dashboard/dashboard.ts): indicadores y accesos rápidos.
