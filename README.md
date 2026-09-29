# DETALLES PARA CORRECCION ENTREGA PRELIMINAR 
## Acceso oculto para admin : click 5 veces sobre "cineverse" ubicado luego de "Bienvenido a" en el formulario de login.
## ToDo:
### Funcionalidad de reembolsar entrada , obtener saldo a favor y posibilidad de usarlo para reducir el precio
### Funcionalidad de canjear cupones de bienvenida y para +50 por descuentos 
### Módulo Empleado: 
- Implementar interfaz de validación de códigos QR (escaneo por cámara e ingreso manual) para acceso a salas y entrega en Candy Bar.
- Agregar rol empleado , para al loguear con una cuenta con este rol se direccione hacia empleado/validarQr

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

#### Navegación y guards

Las rutas están definidas en `src/app/app.routes.ts`:

- Las películas, cartelera, registro e inicio de sesión son rutas públicas.
- `/perfil` requiere una sesión válida mediante `authGuard`.
- `/admin` requiere autenticación y el rol `admin` mediante `roleGuard`.
- `/empleado/validar-qr` acepta los roles `admin` y `empleado`.

El guard de autenticación consulta el usuario actual en Supabase Auth. El guard de rol consulta el rol almacenado en la tabla `perfiles` y redirige a una zona pública si el usuario no tiene permisos.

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

Supabase Realtime informa altas, modificaciones y eliminaciones de bloqueos. De esta forma, otros usuarios ven inmediatamente que un asiento está reservado temporalmente. Al confirmar, `confirmar_butacas_compra` comprueba que los asientos sigan perteneciendo a la sesión actual y los confirma de forma segura.

### Asignación automática de salas

En la creación individual y por patrón, dejar la sala en asignación automática hace que `FuncionService` consulte las salas activas y los horarios ya guardados. La utilidad `core/utils/disponibilidad-salas.ts` elige la primera sala disponible y exige 30 minutos entre funciones de una misma sala.

Los patrones se recorren en orden cronológico. Cada sala elegida se agrega temporalmente a la planificación para no asignarla a otra función incompatible del mismo patrón. El servicio comprueba todas las fechas antes de insertar: si alguna no tiene sala disponible, devuelve las fechas y motivos del conflicto y no crea funciones del patrón. La utilidad tiene pruebas unitarias para solapamientos, pausa técnica y selección de sala.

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

### URL pública del sitio

**URL Pública del Sitio:** 
## https://gestion-cine-vazquez142.vercel.app/
