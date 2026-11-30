# Panel de administración FEDE

## Alcance y entidades existentes

El panel reutiliza `User`, `Evaluation`, `Answer`, `Question`, `Option` y
`Certificate` de `app/main.py`; no crea tablas duplicadas para usuarios,
respuestas ni constancias. La aplicación actualmente emite una constancia
por curso al aprobar los tres módulos, no una constancia separada por módulo.
La acción administrativa de reemisión mantiene esa regla y el formato/folio
vigente de la constancia existente.

## Acceso inicial y autorización

Todas las rutas bajo `/api/admin/` requieren `require_admin`. Esta dependencia
valida la sesión JWT, consulta la cuenta activa y exige tanto el rol actual
`admin` en la base de datos como una fila independiente en
`admin_access_grants`. El valor `role` que guarda el navegador es solo
informativo: cambiarlo no crea la concesión ni permite llamar las rutas. La
interfaz consulta `/api/admin/access` al iniciar sesión y solo muestra el panel
si el backend confirma el acceso; cada operación vuelve a validar el permiso.
La fila de concesión solo la crean la migración de cuentas existentes, el
bootstrap local o una operación protegida por otro administrador.

Para crear el primer administrador:

1. Registra la cuenta mediante el formulario público normal.
2. Desde el directorio `backend`, con la base de datos de la aplicación
   configurada, ejecuta:

   ```sh
   python -m app.admin_bootstrap correo@ejemplo.org
   ```

El comando eleva la cuenta existente, crea la concesión independiente, la activa
e incrementa su versión de token para invalidar sesiones anteriores. No se debe
usar como endpoint público. Después de elevarla, inicia sesión de nuevo.

## Migración

La revisión Alembic `20261127_005` agrega `users.role`, `users.is_active`,
`evaluations.voided_at`, `evaluations.voided_by`, `certificates.revoked_at` y
`admin_action_logs`. La revisión `20261127_006` crea `admin_access_grants` y
concede acceso a las cuentas que ya tenían el rol administrativo, para
conservar su acceso al actualizar. La concesión queda separada del campo
informativo de rol.

En un entorno con la configuración de base de datos de la aplicación:

```sh
cd backend
alembic upgrade head
```

Realiza primero una copia de seguridad y aplica la migración en staging antes
de producción. La inicialización de esquema de la aplicación no reemplaza la
migración versionada ni la verificación de la base productiva. Las revisiones
anteriores de este repositorio presuponen el esquema base ya creado y una base
compatible con sus operaciones existentes (la primera revisión incluye sintaxis
`ALTER TABLE ... MODIFY`); por ello, no se debe probar toda la cadena sobre una
base SQLite vacía. La revisión administrativa se probó de forma aislada en
SQLite, incluida la conservación de filas previas.

## Endpoints administrativos

Cada cambio sensible requiere `confirm: true` y un `reason` de al menos cinco
caracteres. Los fallos devuelven códigos HTTP y `detail` legible por el cliente.

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/admin/access` | Verifica sesión y concesión administrativa desde el backend. |
| `GET` | `/api/admin/users?q=&role=all&active=all&page=1&page_size=20` | Buscar cuentas, filtrar rol/estado y paginar. |
| `POST` | `/api/admin/users` | Crear administrador con nombre, apellidos, correo, CURP y contraseña inicial. |
| `PATCH` | `/api/admin/users/{user_id}` | Editar datos y cambiar rol/estado; los cambios de acceso requieren confirmación y motivo. |
| `POST` | `/api/admin/users/{user_id}/modules/{module_id}/reset-attempts` | Invalidar, sin borrar, los intentos del módulo y auditar quién/cuándo/por qué. |
| `POST` | `/api/admin/users/{user_id}/certificate/reissue` | Reemitir la constancia del curso a quien aprobó los tres módulos. |
| `GET` | `/api/admin/evaluations?module_id=&date_from=&date_to=&status=all&q=&page=1&page_size=20` | Consultar evaluaciones y respuestas elegidas con filtros. |
| `GET` | `/api/admin/stats` | Indicadores, resultados por módulo, tendencia diaria y distribución por sector. |
| `GET` | `/api/admin/audit-logs?page=1&page_size=25&target_user_id=` | Consultar el historial de acciones administrativas. |

### Reglas sensibles

- No se permite degradar o desactivar al propio administrador ni dejar el
  sistema sin administradores activos.
- La autorización requiere tanto `users.role = 'admin'` como una fila
  correspondiente en `admin_access_grants`; el cliente no puede otorgar ni
  alterar esa concesión.
- Los cambios de rol o estado incrementan la versión de token del usuario y
  cierran sus sesiones vigentes.
- El restablecimiento marca las evaluaciones con `voided_at`/`voided_by`, sin
  eliminarlas. Las evaluaciones invalidadas no se contabilizan para intentos,
  aprobación ni elegibilidad de constancia; se conservan para auditoría.
- Si se restablecen intentos que sustentan una constancia, esta se revoca. La
  verificación pública no acepta constancias revocadas.
- La reemisión requiere aprobar todos los módulos y rota el folio anterior.
- Las acciones guardan actor, usuario afectado, módulo/evaluación relacionados,
  motivo y fecha en `admin_action_logs`.

## Validación

Ejecuta desde la raíz del proyecto:

```sh
cd backend && python -m unittest discover -s tests
cd frontend && npm test
cd frontend && npm run build
```

La prueba de integración de la migración debe usar una base temporal compatible
con el motor de producción y una copia de datos representativa; las pruebas
unitarias SQLite no sustituyen esa verificación.
