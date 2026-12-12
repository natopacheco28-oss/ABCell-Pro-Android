# ABCell Móvil — control de versiones

Regla: cada modificación que se entregue suma version `versionCode` y
sube `versionName`. El APK se entrega siempre firmado y con el nombre
`ABCell Movil V<version>.apk`. Nunca usar la palabra debug en el nombre
del archivo entregado.

| versionName | versionCode | Fecha       | Cambios |
|-------------|-------------|-------------|---------|
| 1.0.0       | 1           | 2026-12-11  | Primera APK: panel, ordenes, inventario, catalogo, clientes, caja y configuracion. Login por defecto `nato` / `1208`; clave maestra `1208` para crear usuarios y borrar datos. Sin ADB ni Electron. |
| 1.1.0       | 2           | 2026-12-11  | Login: boton «Recordar usuario y contraseña en este telefono». Al marcarlo, el usuario y la contraseña quedan guardados y ya vienen escritos al abrir la app. |
| 1.2.0       | 3           | 2026-12-11  | Login sin datos visibles (sin usuario ni clave maestra en pantalla). Notas con guardar e imprimir. Patron largo ya no se sale de pantalla. Barra inferior siempre visible. Secciones separadas: Catalogo, Servicios, Clientes, Notas, Impresoras. Configuracion con desplazamiento completo. Impresoras Bluetooth 58/80 mm (ESC/POS) con logo. Datos del negocio y logo. Crear usuarios con clave maestra (sin mostrarla). Borrado total de datos. Datos demo para revisar funciones. |
| 1.3.0       | 4           | 2026-12-11  | Icono nuevo de la app (telefono turquesa con llaves cruzadas, fondo oscuro). Correccion del desplazamiento: todas las pantallas deslizan hacia abajo (se quito el bloqueo de overflow del cuerpo). La pantalla Nueva orden ya desliza. Impresoras: se quito el boton duplicado «Actualizar lista». Boton Mas: ventana con cuadricula de secciones (3 columnas) en vez de la franja descuadrada. Garantia por defecto con el texto exacto pedido (6 lineas, 15 dias, nota fisica o digital, equipos olvidados 30 dias). Datos demo mas visibles: tarjeta en Configuracion y acceso desde Mas. |
| 1.4.0       | 5           | 2026-12-12  | Boton atras del telefono: cierra la ventana abierta (modal, detalle o edicion de orden), luego vuelve a Panel y solo el segundo toque seguido sale de la app. Impresoras: tiempos limite de busqueda 20s, conexion 25s e impresion 30s para que la pantalla nunca quede congelada. Nueva orden: valida anticipo vacio, enfoca el primer error con desplazamiento al campo, muestra error si el guardado falla y confirma leyendo la orden de vuelta. Almacenamiento: si localStorage falla, muestra error claro en vez de fingir guardado. |
| 1.5.0       | 6           | 2026-12-12  | Copia de seguridad en Google Drive de la cuenta del usuario. En Configuracion: vincular cuenta de Google, copia automatica nunca/diaria/semanal/mensual con hora elegida, boton «Hacer copia ahora» y «Restaurar ultima copia» tras formatear el equipo. La copia va a la carpeta oculta de la cuenta (appDataFolder), maximo 3 copias, y sube el JSON pendiente con red. Requiere el ID de cliente web de Google inyectado al compilar con DRIVE_WEB_CLIENT_ID; sin el, el plugin rechaza con mensaje claro y la app local sigue funcionando. Sin prueba en telefono real. |
| 1.5.1       | 7           | 2026-12-12  | Mismo respaldo Drive de 1.5.0, compilado con el ID de cliente web real de Google (propiedad DRIVE_WEB_CLIENT_ID). La app puede conectar la cuenta del usuario. Cada usuario usa su propia cuenta de Google. Sin prueba en telefono real. |
| 1.5.2       | 8           | 2026-12-12  | Drive probado en telefono real y funcionando. Marca de Google publicada (página principal y politica de privacidad en linea gratis, sin tarjeta). «Crear usuario» cambia a «Cambiar mi usuario y contraseña»: edita el usuario de la sesion actual (protegido por la contraseña actual; contraseña nueva opcional), solo en esta instalacion. El acceso inicial regresa tras desinstalar y reinstalar. Correccion del teclado en ventanas: ya no enfoca en cada tecla (Modal enfoca solo al abrir). La copia pendiente de Drive se agrupa 2 segundos tras el ultimo guardado para no pesar en cada tecla. |

## Llave de firma (release)

Archivo: `android/abcell-movil.keystore`
Alias: `abcell`
Contraseña del almacen y de la llave: guardada fuera del repositorio (no se publica).

Guarda una copia de este archivo y de su contraseña. Sin ellos no podras
firmar actualizaciones futuras y los clientes tendran que desinstalar la
app para instalar la nueva version.

## Como compilar una nueva version

1. Subir `versionName` y `versionCode` en `android/app/build.gradle`.
2. Subir `"version"` en `package.json`.
3. Agregar la fila en la tabla de arriba.
4. `bun run build` y `bun x cap sync android`.
5. Con JDK 21 y `ANDROID_HOME` apuntando al SDK:
   `./gradlew assembleRelease --no-daemon` dentro de `android/`.
6. `zipalign` y `apksigner sign` con `android/abcell-movil.keystore`.
7. Entregar solo `ABCell Movil V<version>.apk`.
