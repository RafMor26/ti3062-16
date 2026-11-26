# ti3062-16 — Sistema de gestión del Proyecto Integrador de Seguridad

Sistema web de gestión, planificación y documentación de la Evaluación 4 de TI3062 (Seguridad de la Información, INACAP La Serena). Reemplaza al informe tradicional: el proyecto se registra en el sistema y el documento técnico en PDF se genera desde esos datos.

- **Autor:** Rafael Morales — número de lista 16
- **Docente:** Daniel Ruz Moreno
- **Repositorio:** https://github.com/RafMor26/ti3062-16
- **Sistema publicado:** https://ti3062-16.pages.dev
- **Datos del proyecto:** [`data/proyecto-16.json`](data/proyecto-16.json)

## Estado

En construcción. Los módulos se agregan de forma progresiva.

## Uso

1. Abrir https://ti3062-16.pages.dev.
2. Los cambios se guardan en el navegador.
3. Para respaldar o mover el proyecto, usar **Exportar JSON**. Para restaurarlo, usar **Importar JSON** con el archivo `data/proyecto-16.json` de este repositorio.
4. El botón **Generar PDF** construye el documento técnico desde los datos registrados.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `index.html` | Sistema web (página estática) |
| `data/proyecto-16.json` | Datos completos del proyecto |

## Publicación

Cloudflare Pages conectado a este repositorio, sin comando de compilación y con la raíz del repositorio como directorio de salida.
