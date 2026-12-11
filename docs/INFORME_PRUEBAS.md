# Informe técnico de pruebas

## Plataforma web del Centro de Enseñanza Automovilística Conductores La Unión

| Campo | Valor |
|---|---|
| Ubicación | Pasto – Nariño |
| Fecha de ejecución | 30 de noviembre de 2026 |
| Alcance | Revisión de la API Node.js/Express y de la aplicación Angular |

**Estado global:** validación parcial. Pasaron 11 pruebas unitarias del frontend y 13 comprobaciones HTTP aisladas del backend; la navegación y responsividad básica también se verificaron en navegador. La compilación de producción falla por presupuesto y quedan sin validar persistencia, flujos autenticados, accesibilidad formal y rendimiento.

## 1. Introducción

Este documento consolida la evidencia disponible sobre la calidad de la plataforma web del Centro de Enseñanza Automovilística Conductores La Unión. La aplicación está conformada por un backend REST con persistencia MongoDB y un frontend Angular que ofrece páginas públicas, formularios y vistas administrativas.

La revisión incluyó la repetición de la suite unitaria disponible para el frontend, compilaciones de desarrollo y producción, 13 comprobaciones HTTP contra una instancia Express temporal sin base de datos, navegación de vistas en un navegador integrado y mediciones de desbordamiento horizontal en varios viewports. No se encontraron pruebas automatizadas propias del backend ni evidencia de ejecuciones de Postman, Selenium, Cypress o Lighthouse.

Por este motivo, las tablas distinguen entre **aprobado** (ejecutado y con evidencia), **fallido** (ejecutado y con error) y **no ejecutado** (caso representativo recomendado, sin resultado experimental). La inspección del código permite identificar rutas y validaciones implementadas, pero no sustituye una prueba contra la API en ejecución ni demuestra persistencia, seguridad o rendimiento.

## 2. Alcance y entorno de validación

| Elemento | Evidencia y alcance |
|---|---|
| Backend | Node.js, Express, Mongoose y MongoDB. No declara script ni suite de pruebas propios. Se ejecutaron 13 comprobaciones HTTP negativas sobre Express, sin conectar MongoDB ni escribir datos. |
| Frontend | Aplicación Angular; las pruebas existentes usan Angular TestBed y Vitest a través del ejecutor de Angular. |
| Suite repetida | `npm test -- --watch=false` desde `frontend/`: 3 archivos de prueba, 11 aprobadas, 0 fallidas y código de salida 0. |
| Compilación de desarrollo | `npm run build -- --configuration development` desde `frontend/`: compilación aprobada, código de salida 0. |
| Compilación de producción | `npm run build` desde `frontend/`: compilación fallida, código de salida 1, por exceder el presupuesto de tamaño del bundle inicial. |
| API / base de datos | El `.env` configura una base remota `launion_db`, sin indicar que sea de pruebas; el servicio MongoDB local figura detenido. Se evitó utilizar la conexión configurada. No hay evidencia de persistencia verificada. |
| Navegador | Se inició Angular en `http://127.0.0.1:4200` y se verificaron vistas públicas, login, redirección de ruta protegida y 21 combinaciones de 7 rutas × 3 tamaños. Solo se evaluó un navegador integrado; no es una prueba de compatibilidad entre navegadores. |

## 3. Pruebas de backend

### 3.1 Objetivo

El objetivo de las pruebas backend es verificar que los endpoints reciban, validen y procesen correctamente las solicitudes del sistema; que persistan y consulten la información prevista; y que protejan las operaciones administrativas mediante autenticación JWT y autorización por roles. También deben comprobar el manejo de errores, la integridad de los datos y la estabilidad bajo carga.

### 3.2 Tipos de prueba y estado

| Tipo de prueba | Alcance esperado | Herramientas previstas o apropiadas | Estado observado |
|---|---|---|---|
| Unitaria | Validación de controladores, utilidades, modelos y reglas de negocio aisladas. | Vitest o Jest, dobles de prueba y validaciones Mongoose. | No hay suite propia identificada ni script de pruebas backend. No ejecutada. |
| Integración | Interacción entre Express, middlewares, controladores y MongoDB. | Supertest con una base de datos de pruebas MongoDB aislada. | No ejecutada; no existe evidencia de configuración de base de datos de prueba o pruebas de integración. |
| API funcional | Códigos HTTP, validaciones de entrada, identificadores y operaciones CRUD. | Cliente HTTP integrado de Node.js contra Express; Postman/Newman o Supertest para una suite mantenible. | Parcial: 13 verificaciones HTTP aisladas de estados 400/401 aprobadas. Sin consultas exitosas ni CRUD dependiente de base de datos. |
| Seguridad | JWT ausente, inválido o expirado; control de roles; exposición de datos; validación y cabeceras. | Supertest/Postman y pruebas de autorización. | Parcial: se verificaron bloqueos sin credenciales en rutas protegidas. No se probaron JWT inválidos/expirados, roles válidos ni fuga de datos. |
| Rendimiento | Latencia, throughput, errores bajo concurrencia y consultas a MongoDB. | k6, Artillery o JMeter. | No ejecutada. No se obtuvieron tiempos de respuesta ni percentiles. |
| Recuperación y manejo de errores | Identificadores inválidos, recursos inexistentes, duplicados y errores de persistencia. | Supertest y MongoDB de pruebas. | No ejecutada. El código define validadores y middleware de error, pero el comportamiento HTTP no se verificó en ejecución. |

### 3.3 Endpoints incluidos en el alcance

Las rutas de recursos están registradas principalmente bajo `/api/v1`. La aplicación también mantiene alias sin versión para algunos recursos. Los endpoints siguientes se identificaron mediante revisión de Express; solo se ejercitaron las validaciones de entrada y accesos no autenticados detallados en los casos.

| Recurso / flujo | Endpoints identificados | Propósito de prueba |
|---|---|---|
| Autenticación | `POST /api/v1/auth/login`, `POST /api/v1/auth/register`, `POST /api/v1/auth/forgot-password`, `GET /api/v1/auth/me`; se registra también el alias `/api/auth`. | Inicio de sesión, validación de credenciales, protección del perfil y autorización de registro. |
| Cursos | `GET /api/v1/cursos`, `GET /api/v1/cursos/:id`, `POST /api/v1/cursos`, `PUT /api/v1/cursos/:id`, `DELETE /api/v1/cursos/:id`. | Consulta pública, identificador inválido y operaciones administrativas con rol autorizado. |
| Horarios | `GET /api/v1/horarios`, `GET /api/v1/horarios/:id`, `POST /api/v1/horarios`, `PUT /api/v1/horarios/:id`, `DELETE /api/v1/horarios/:id`. | Lectura, reglas de disponibilidad y operaciones administrativas. |
| Novedades | `GET /api/v1/novedades`, `GET /api/v1/novedades/:id`, `POST /api/v1/novedades`, `PUT /api/v1/novedades/:id`, `DELETE /api/v1/novedades/:id`. | Publicación visible y administración protegida. |
| Inscripción y solicitudes | `POST /api/v1/solicitudes`, `GET /api/v1/solicitudes`, `GET /api/v1/solicitudes/:id`, `PUT /api/v1/solicitudes/:id/estado`. | Registro público, consulta administrativa, filtros, cambio de estado y persistencia. |
| Contacto | Se procesa como solicitud con `tipo: "contacto"` mediante `POST /api/v1/solicitudes`; no se identificó un endpoint REST independiente para contacto. | Validación de datos y almacenamiento del mensaje. |
| Servicios | `GET /api/v1/servicios`, `GET /api/v1/servicios/:id`, `POST /api/v1/servicios`, `PUT /api/v1/servicios/:id`, `DELETE /api/v1/servicios/:id`. | Lectura pública y mantenimiento administrativo de servicios. |

### 3.4 Casos de prueba backend representativos

La matriz separa los casos que pudieron ejecutarse sin base de datos de los flujos que requieren datos persistentes o credenciales.

| ID | Descripción y datos de entrada | Resultado esperado | Resultado obtenido |
|---|---|---|---|
| BE-AUT-01 | Iniciar sesión con correo registrado, contraseña válida y cuenta activa. | HTTP 200; respuesta con token JWT y datos de perfil no sensibles. | **No ejecutado.** No se realizaron solicitudes contra el servidor. |
| BE-AUT-02 | Consultar `GET /api/v1/auth/me` sin token. | HTTP 401/403; no se devuelve información privada. | **Aprobado (401).** Se comprobó el rechazo sin credenciales. Token inválido/expirado no probado. |
| BE-SOL-01 | Enviar una preinscripción con nombre, correo, teléfono y un `cursoInteres` válido; consultar luego el registro como usuario autorizado. | Creación aceptada y lectura posterior con los mismos datos normalizados; confirmación de persistencia en MongoDB. | **No ejecutado.** No se comprobó persistencia ni lectura posterior. |
| BE-SOL-02 | Enviar un cuerpo vacío a `POST /api/v1/solicitudes`. | HTTP 400 con errores de validación; no se crea un registro. | **Aprobado (400).** La validación respondió antes de acceder al controlador de persistencia. |
| BE-CON-01 | Enviar `tipo: "contacto"` con nombre, correo, teléfono y mensaje, sin curso. | Solicitud de contacto creada correctamente, con tipo contacto y sin exigir curso. | **No ejecutado.** El flujo de API no fue probado. |
| BE-ADM-01 | Consultar solicitudes y enviar altas de cursos, horarios, novedades y servicios sin token; intentar registrar usuario sin token. | Acceso denegado antes de ejecutar la operación protegida. | **Aprobado (401).** Las seis operaciones de control de acceso probadas rechazaron las peticiones sin credenciales. Roles válidos no probados. |
| BE-VAL-01 | Consultar cursos, horarios, novedades y servicios con identificadores no válidos. | HTTP 400 antes de consultar la base de datos. | **Aprobado (400).** Los cuatro recursos rechazaron los identificadores inválidos. |
| BE-CRUD-01 | Crear, consultar, actualizar y eliminar curso, horario y novedad con datos válidos. | Códigos HTTP y respuestas coherentes; lectura refleja cambios y eliminación deja el recurso no disponible. | **No ejecutado.** Requiere base de pruebas; no se usó la conexión remota. |

### 3.5 Métricas y conclusiones de backend

| Métrica | Resultado |
|---|---|
| Pruebas automatizadas backend identificadas | 0 suites propias identificadas en el manifiesto y en el inventario revisado. |
| Comprobaciones HTTP backend ejecutadas | 13 aprobadas, 0 fallidas; pruebas negativas de validación y autenticación en un servidor Express temporal, sin MongoDB. |
| Cobertura de código | No medida; no se configuró ni ejecutó instrumentación de cobertura para backend. |
| Tiempos de respuesta / throughput | No medidos como métrica de rendimiento; las comprobaciones locales solo validaron códigos HTTP y no representan latencia de servicio con base de datos. |
| Errores HTTP observados en API | Ningún resultado distinto al esperado en los 13 casos negativos: 6 respuestas HTTP 400 y 7 respuestas HTTP 401. |
| Herramientas externas (Postman, Swagger, k6, etc.) | No hay evidencia en el repositorio de colecciones, informes o ejecuciones de estas herramientas. |

Las respuestas de validación y los bloqueos ante ausencia de credenciales sí fueron comprobados en ejecución. La validación no cubrió escritura/lectura en MongoDB, inicio de sesión exitoso, roles autorizados ni operaciones CRUD; el backend queda **parcialmente validado**, no aprobado de extremo a extremo. Se recomienda convertir los casos HTTP aislados en una suite mantenible con Supertest y una instancia MongoDB de pruebas, añadir flujos exitosos y generar cobertura.

## 4. Pruebas de frontend

### 4.1 Objetivo

Las pruebas frontend buscan verificar que las vistas principales rendericen la información prevista, que los controles de navegación apunten a las rutas correctas, que los formularios apliquen validaciones y que las operaciones administrativas de interfaz muestren y permitan manipular datos de forma básica.

### 4.2 Tipos de prueba y herramientas

| Tipo de prueba | Herramienta / técnica | Evidencia y estado |
|---|---|---|
| Unitaria de componentes | Angular TestBed y Vitest 5.0.5 mediante `ng test`. | Ejecutada: 11 pruebas aprobadas en 3 archivos. |
| Funcional de interfaz aislada | Eventos DOM y comprobación de contenido, botones, formularios y enlaces dentro de componentes montados en pruebas. | Ejecutada: 11 pruebas unitarias aprobadas; no representa un recorrido navegador-servidor. |
| Smoke de navegación en navegador | Navegador integrado contra el servidor local de Angular. | Ejecutado para inicio, servicios, horarios, trámites, contacto, solicitud y login; las vistas renderizaron. `/admin` redirigió a `/admin/login` sin token. |
| Integración frontend-backend | Cliente HTTP Angular contra API real. | No ejecutada; algunos componentes usan servicios simulados y no se verificó interacción con una API disponible. |
| Usabilidad | Evaluación manual con usuarios o heurísticas. | No ejecutada. |
| Responsividad | Verificación de overflow horizontal con viewports de 375×812, 768×1024 y 1366×900. | 21 combinaciones (7 vistas × 3 tamaños) sin overflow horizontal. No es una evaluación de usabilidad visual completa. |
| Compatibilidad de navegadores | Chrome, Firefox, Edge, Safari u otros. | No ejecutada; Vitest/DOM no acredita compatibilidad real entre navegadores. |
| Accesibilidad | Lighthouse, axe u otra evaluación WCAG. | No ejecutada; no hay puntuación disponible. |
| Rendimiento percibido | Lighthouse/Web Vitals o medición de carga en navegador. | No ejecutada. Solo se dispone del tamaño de los bundles producido por la compilación. |
| Compilación | Angular CLI (`ng build`). | Desarrollo: aprobada. Producción: fallida por presupuesto del bundle inicial. |

### 4.3 Casos ejecutados y resultados

| ID | Vista / descripción | Pasos realizados en la prueba | Resultado esperado | Resultado obtenido |
|---|---|---|---|---|
| FE-IN-01 | Inicio: contenido principal y ruta de inscripción. | Montar `InicioComponent`; revisar encabezado, enlace a solicitud, imagen, sedes y beneficios. | Renderiza el contenido, la imagen y el enlace esperados. | **Aprobado.** Aserciones satisfechas. |
| FE-IN-02 | Inicio: pasos, FAQ e interacción. | Montar la vista; verificar pasos y testimonios; activar el segundo botón del acordeón. | Se muestran las secciones y cambia el estado `aria-expanded` de la pregunta activada. | **Aprobado.** Aserciones satisfechas. |
| FE-SER-01 | Servicios: catálogo de cursos. | Montar `ServiciosComponent`; verificar tarjetas de cursos, categorías y botones. | Se representan los seis cursos y sus controles de requisitos. | **Aprobado.** Aserciones satisfechas. |
| FE-HOR-01 | Horarios: información visible. | Montar `HorariosComponent`; comprobar días, horas y llamada a consultar disponibilidad. | La información horaria prevista aparece en la vista. | **Aprobado.** Aserciones satisfechas. |
| FE-SOL-01 | Formulario público de preinscripción: validación local. | Montar `SolicitudComponent`; enviar el formulario vacío; comprobar campos marcados inválidos. | Los campos obligatorios muestran estado de validación. | **Aprobado.** La prueba confirma campos `.is-invalid`; no confirma que la API reciba o persista una solicitud. |
| FE-NAV-01 | Navegación pública. | Montar `NavbarComponent`; extraer enlaces de navegación y comprobar rutas de inicio, servicios, horarios, contacto y solicitud. | Los enlaces apuntan a las rutas públicas correspondientes. | **Aprobado.** Aserciones satisfechas. |
| FE-ADM-01 | Administración: solicitudes. | Montar `SolicitudesComponent`; revisar filas y filtrar por “Camila” cuando está disponible el campo. | Se muestra información y el filtro conserva el resultado coincidente. | **Aprobado.** Aserciones satisfechas; los datos no provienen de backend real. |
| FE-ADM-02 | Administración: cursos y reportes. | Montar cursos con un servicio simulado, comprobar listado y apertura del editor; comprobar textos KPI en reportes. | Se muestran cursos, editor y métricas de reportes. | **Aprobado.** Aserciones satisfechas con datos simulados. |
| FE-ADM-03 | Contenedor administrativo / rutas públicas. | Navegar en el router de prueba entre `/admin/login` y `/inicio`; revisar visibilidad del pie de página. | El pie se oculta en login administrativo y se muestra en ruta pública. | **Aprobado.** Aserciones satisfechas. |
| FE-BR-01 | Navegación real de vistas. | Iniciar el servidor local y abrir inicio, servicios, horarios, trámites, contacto, solicitud y login en navegador. | Cada ruta presenta su vista principal sin error de renderizado. | **Aprobado.** Las siete vistas renderizaron; `/admin` sin sesión redirigió a `/admin/login`. No se inició sesión ni se accedió al panel con rol válido. |
| FE-BR-02 | Formulario de solicitud vacío en navegador. | Enviar el formulario sin diligenciar los campos obligatorios. | Se muestran mensajes de validación y se impide el envío. | **Aprobado parcialmente.** Se mostraron mensajes para nombre, teléfono, correo y curso; no se envió petición a la API. |
| FE-BR-03 | Login vacío y feedback. | Enviar el formulario de login vacío e inspeccionar el estado y feedback accesible de los campos. | Los campos inválidos muestran al usuario qué debe corregir, además de impedir la autenticación. | **Fallido.** Los controles quedaron `ng-invalid`/`ng-touched`, pero no se mostró mensaje ni `aria-invalid`; solo se registró una advertencia en consola. |
| FE-RESP-01 | Desbordamiento horizontal en páginas públicas y login. | Medir ancho de documento frente al viewport en 7 rutas y 3 tamaños de pantalla. | Ninguna combinación requiere desplazamiento horizontal involuntario. | **Aprobado: 21/21 combinaciones.** Ningún ancho de documento superó el ancho del viewport. |

Los nueve casos FE-IN a FE-ADM anteriores agrupan las aserciones de **11 pruebas unitarias** distribuidas en `app.spec.ts` (7), `admin-views.spec.ts` (3) y `dashboard-home.component.spec.ts` (1). La ejecución repetida obtuvo **3 archivos aprobados, 11 pruebas aprobadas, 0 fallidas, código de salida 0**. Además, se realizó smoke de rutas y una comprobación responsive en navegador; el caso FE-BR-03 identificó falta de feedback visible en el login vacío.

### 4.4 Vistas cubiertas y pendientes

| Vista solicitada | Nivel de evidencia |
|---|---|
| Inicio | Pruebas unitarias de contenido, navegación y FAQ; vista abierta en navegador y responsive incluido. |
| Servicios | Prueba unitaria de catálogo; vista abierta en navegador y responsive incluido. |
| Horarios | Prueba unitaria de contenido; vista abierta en navegador y responsive incluido. |
| Trámites | Vista abierta en navegador y responsive incluido. Se observó una advertencia Angular por imagen sobredimensionada. |
| Contacto | Vista informativa abierta en navegador y responsive incluido. La vista ofrece enlace al formulario de solicitud; no se validó envío de contacto al backend. |
| Login | Vista abierta en navegador y responsive incluido. El formulario vacío no informa visualmente los errores; autenticación real no probada. |
| Panel administrativo | Pruebas unitarias parciales sobre solicitudes, cursos y reportes. El acceso directo sin token redirige al login; no se probaron vistas protegidas con una sesión real. |

### 4.5 Métricas, hallazgos y conclusiones de frontend

| Métrica | Resultado |
|---|---|
| Archivos de prueba ejecutados | 3 aprobados. |
| Pruebas unitarias/componentes | 11 aprobadas, 0 fallidas. |
| Comprobaciones de navegador | 7 vistas renderizadas; `/admin` redirigió al login al no existir sesión. |
| Viewports | 21 combinaciones: 7 rutas × 3 tamaños; 0 desbordamientos horizontales detectados. |
| Cobertura de código | No medida; el resultado de Vitest no incluye porcentaje de cobertura. |
| Tiempo de respuesta de páginas | No medido en navegador; no se ejecutó Lighthouse ni una medición Web Vitals. |
| Accesibilidad | Sin puntuación; no se ejecutó Lighthouse/axe ni auditoría WCAG. |
| Feedback del login vacío | 1 defecto observado: campos inválidos sin mensaje visual ni atributo `aria-invalid`. |
| Advertencias de navegador | Angular `NG0913` en `/tramites` por la imagen `/img/certificado-fisico.jpg` con dimensiones intrínsecas muy superiores al tamaño renderizado. |
| Bundle inicial de producción | Total aproximado de 1,01 MB; excedió el límite de error de 1 MB en 10,46 kB. Angular también emitió advertencia por exceder el umbral de 500 kB. |
| Bundle de desarrollo | Total aproximado de 2,72 MB; compilación de desarrollo aprobada. No representa tamaño optimizado de descarga en producción. |
| Error de compilación de producción | 1 error de presupuesto de bundle; comando terminó con código 1. |
| Errores de pruebas unitarias | 0 en la ejecución registrada. |

La suite existente verifica renderizado y comportamientos de componentes, y el smoke de navegador confirmó que las rutas observadas cargan. Las 21 comprobaciones responsive no detectaron overflow horizontal en los tamaños seleccionados; no equivalen a pruebas en varios navegadores ni a una evaluación visual exhaustiva. Se identificó un defecto de feedback en el login vacío y una advertencia por tamaño de imagen en trámites. No se midió accesibilidad formal ni rendimiento de carga. La compilación de desarrollo pasó, pero la de producción debe considerarse **fallida** hasta reducir el bundle o revisar conscientemente los presupuestos. No se recomienda elevar el límite sin analizar previamente las dependencias y oportunidades de optimización.

La integración entre capas requiere atención antes de una validación de extremo a extremo: el ejemplo de configuración backend establece `PORT=3000`, mientras diversos servicios frontend apuntan a `http://localhost:4000`; además, la página de contacto revisada es principalmente informativa y no se comprobó que envíe un registro al endpoint de solicitudes. Estas observaciones son riesgos de configuración/alcance que deben confirmarse en un entorno integrado, no resultados de una prueba HTTP.

## 5. Conclusión general

La repetición obtuvo 11/11 pruebas unitarias del frontend aprobadas, 13/13 comprobaciones HTTP aisladas del backend aprobadas, siete vistas renderizadas en navegador y 21/21 combinaciones responsive sin overflow horizontal. La compilación de desarrollo se completó correctamente. La compilación de producción excedió el presupuesto del bundle inicial en 10,46 kB y terminó con código 1. También se observó que el login vacío no presenta errores de forma visible y que la vista de trámites carga una imagen que genera advertencia de tamaño.

La API solo quedó parcialmente probada: las verificaciones aisladas cubrieron entradas inválidas y rechazo de solicitudes sin autenticación, pero no se conectaron a MongoDB ni probaron persistencia, credenciales correctas, roles autorizados o ciclos CRUD. No hay métricas verificadas de rendimiento, puntuación de accesibilidad ni compatibilidad entre navegadores. El estado global se considera **parcial y sujeto a validación adicional**.

Como siguientes acciones técnicas se recomienda: (1) habilitar una base MongoDB de pruebas aislada y añadir pruebas de integración que verifiquen persistencia; (2) completar casos de éxito para login, roles autorizados y operaciones CRUD; (3) mostrar y asociar mensajes de validación accesibles en el login; (4) optimizar la imagen que genera `NG0913`; (5) armonizar los puertos de la API configurados en backend y frontend; (6) ejecutar Lighthouse y pruebas en varios navegadores; y (7) optimizar el bundle hasta cumplir el presupuesto de producción. El informe no presenta como aprobadas las áreas que no pudieron probarse de forma segura.
