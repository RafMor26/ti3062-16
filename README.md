# ti3062-16 — Sistema de gestión del Proyecto Integrador de Seguridad

Sistema web de gestión, planificación y documentación de la Evaluación 4 de TI3062 (Seguridad de la Información, INACAP La Serena). Reemplaza al informe tradicional: el proyecto se registra en el sistema y el documento técnico en PDF se genera desde esos datos.

- **Autor:** Rafael Morales — número de lista 16
- **Docente:** Daniel Ruz Moreno
- **Repositorio:** https://github.com/RafMor26/ti3062-16
- **Sistema publicado:** https://ti3062-16.pages.dev
- **Datos del proyecto:** [`data/proyecto-16.json`](data/proyecto-16.json)

## Estado

Completo para la entrega: 17 de 17 pruebas aprobadas, 30 de 32 controles NIST SP 800-53 verificados con pruebas y 67 evidencias. La infraestructura en AWS y la aplicación del caso (Arcana Manager) están desplegadas.

## Uso

1. Abrir https://ti3062-16.pages.dev. Los módulos con información del proyecto se desbloquean con el enlace de acceso entregado al docente (en el código solo está el hash SHA-256 de la llave).
2. Los cambios se guardan en el navegador (IndexedDB).
3. Para respaldar o mover el proyecto, usar **Exportar JSON**. Para restaurarlo, usar **Importar JSON** con el archivo `data/proyecto-16.json` de este repositorio.
4. El botón **Imprimir PDF** construye el documento técnico (secciones 0 a 7) desde los datos registrados, con el formato institucional de INACAP.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `index.html`, `gestion.js` | Sistema web de gestión (página estática) |
| `informe.js` | Generador del informe PDF con formato INACAP (jsPDF) |
| `sala3d.js`, `atmosfera.js`, `modelos/` | Portada 3D del sistema (three.js) |
| `data/proyecto-16.json` | Datos completos del proyecto, incluidas las evidencias |
| `_headers` | Cabeceras de seguridad del sitio en Cloudflare Pages (CSP, HSTS, X-Frame-Options) |
| `app/` | Aplicación del caso, Arcana Manager (PHP + MariaDB): código, SQL, despliegue y pruebas |
| `app/deploy/` | Instalación en web-16, TLS hacia bd-16 y actualización del servidor |
| `app/pruebas/` | Pruebas automáticas de seguridad de la aplicación |
| `vendor/` | Bibliotecas y recursos de terceros con sus licencias (jsPDF, three.js, Tahoma de Wine, plantilla INACAP) |

## Seguridad del sitio

- Solo HTTPS (HSTS) y política CSP que permite únicamente scripts del propio sitio.
- No se puede incrustar en otras páginas (`frame-ancestors 'none'` y `X-Frame-Options: DENY`).
- El sitio no tiene servidor ni base de datos: los datos son públicos por requisito de la evaluación y las evidencias no incluyen llaves privadas, códigos QR, secretos MFA ni códigos de emergencia.

## Publicación

Cloudflare Pages conectado a este repositorio, sin comando de compilación y con la raíz del repositorio como directorio de salida.
