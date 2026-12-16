# DUCKIA by Banano Studio

Primera versión de la interfaz de DUCKIA, una experiencia de chat adaptable a escritorio y móvil.

## Estado actual

- Interfaz de chat y pantalla de bienvenida.
- Nueva conversación e historial local en el navegador.
- Diseño adaptable a móvil y escritorio.
- Persistencia temporal de conversaciones mediante `localStorage`.

## Próximos pasos

1. Conectar este repositorio con el proyecto de Vercel destinado a DUCKIA.
2. Configurar Supabase para cuentas y sincronización segura del historial.
3. Conectar un proveedor de modelos de IA desde una función de servidor.
4. Añadir controles de privacidad y gestión de conversaciones.

## Importante

La interfaz actual es una vista previa funcional. Todavía no está conectada a un modelo de IA ni sincroniza conversaciones con Supabase. No se deben incluir claves privadas o secretas en el código del navegador.


## Etapa 12 — administrador de complementos

- La interfaz incluye un registro de complementos locales: Enciclopedia (acceso de consulta desde el chat), Calculadora y Archivos.
- Cada uno puede activarse o desactivarse desde Complementos. Las preferencias se guardan en el navegador actual con la clave `duckia_plugins_v1`.
- GitHub, Supabase, Vercel y Google Drive aparecen como integraciones externas pendientes de autorización segura del lado del servidor. No se consideran conectadas ni se solicitan tokens dentro del chat.
- La activación local solo habilita el acceso a las funciones ya presentes en la interfaz; no crea por sí sola una integración API ni otorga permisos a servicios externos.
