<div align="center">

# TI3062-16 · Proyecto Integrador de Seguridad en Cloud

**Arcana Manager desplegada en AWS, endurecida con controles NIST SP 800-53 y documentada en un sistema de gestión web propio**

[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-en%20l%C3%ADnea-F38020?logo=cloudflarepages&logoColor=white)](https://ti3062-16.pages.dev)
![AWS](https://img.shields.io/badge/AWS-EC2%20%C2%B7%20VPC-FF9900)
![Ubuntu](https://img.shields.io/badge/Ubuntu-26.04-E95420?logo=ubuntu&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8-777BB4?logo=php&logoColor=white)
![MariaDB](https://img.shields.io/badge/MariaDB-11.8-003545?logo=mariadb&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-3D-000000?logo=threedotjs&logoColor=white)
<br>
![NIST](https://img.shields.io/badge/NIST%20SP%20800--53-32%20controles-1F4E79)
![Pruebas](https://img.shields.io/badge/pruebas-17%2F17%20aprobadas-2EA44F)
![Evidencias](https://img.shields.io/badge/evidencias-68-6F42C1)

[**Abrir el sistema de gestión**](https://ti3062-16.pages.dev) · [Datos del proyecto](data/proyecto-16.json) · [Aplicación del caso](app/)

<img src="docs/capturas/sistema-gestion.jpg" alt="Sistema de gestión: habitación 3D con el computador que muestra el avance del proyecto" width="900">

<sub>Portada del sistema de gestión: los objetos de la habitación abren los módulos del proyecto.</sub>

</div>

---

## Contenido

- [Descripción](#descripción)
- [Resultados](#resultados)
- [Capturas](#capturas)
- [Arquitectura](#arquitectura)
- [Seguridad por capas](#seguridad-por-capas)
- [Pruebas de seguridad](#pruebas-de-seguridad)
- [Uso del sistema de gestión](#uso-del-sistema-de-gestión)
- [Aplicación del caso: Arcana Manager](#aplicación-del-caso-arcana-manager)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Créditos y licencias](#créditos-y-licencias)
- [Autor](#autor)

## Descripción

Proyecto de la **Evaluación 4 de TI3062 Seguridad de la Información** (INACAP La Serena). Tiene dos partes:

- **El caso, Arcana Manager:** una liga online de managers del MOBA ficticio *Arcana*. Los organizadores programan partidas y los managers fichan agentes. Cada partida se simula y queda guardada como resultado verificable. La aplicación corre en AWS, en una VPC con una subred pública y una privada, y se protegió con controles de **NIST SP 800-53 Rev. 5** en red, sistema operativo, base de datos y aplicación.
- **El sistema de gestión:** reemplaza el informe tradicional. Ahí se registran la planificación, el análisis, los controles, las evidencias, la bitácora y las pruebas. Desde esos mismos datos se genera el **documento técnico en PDF** con el formato institucional de INACAP.

## Resultados

| Indicador | Resultado |
| --- | --- |
| Pruebas de seguridad | **17 de 17 aprobadas** (P1 a P17) |
| Controles NIST SP 800-53 | **32**: 30 verificados con pruebas, 1 implementado y 1 planificado |
| Evidencias registradas | **68** |
| Hallazgos documentados | **18**, cada uno con su corrección o tratamiento |
| Riesgos residuales | **11**, con impacto y mejora propuesta |
| Pruebas automáticas de la app | **95 de 95 casos** aprobados (P16) |
| Planificación | 11 hitos y 55 tareas por rol (administración, desarrollo y auditoría) |
| Historial | Más de 90 commits desde el 26 de noviembre de 2026 |

## Capturas

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/arcana-entrada.jpg" alt="Pantalla de entrada de Arcana Manager"></td>
    <td width="50%"><img src="docs/capturas/arcana-liga.jpg" alt="Tabla de la liga en Arcana Manager"></td>
  </tr>
  <tr>
    <td align="center"><sub>Entrada a Arcana Manager</sub></td>
    <td align="center"><sub>Tabla de la liga y últimos resultados</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/arcana-repeticion.jpg" alt="Repetición 3D de una partida"></td>
    <td width="50%"><img src="docs/capturas/resumen.jpg" alt="Módulo Resumen del sistema de gestión"></td>
  </tr>
  <tr>
    <td align="center"><sub>Repetición 3D de una partida simulada</sub></td>
    <td align="center"><sub>Indicadores del sistema de gestión</sub></td>
  </tr>
</table>

<sub>Las capturas de Arcana Manager son de la vista previa local, con cuentas de prueba.</sub>

## Arquitectura

```mermaid
flowchart LR
    U(["Usuarios<br/>Internet"])
    A(["Administrador<br/>IP autorizada /32"])

    subgraph AWS["AWS us-east-1 · VPC-16 · 10.16.0.0/16"]
        direction LR
        subgraph PUB["subred-publica-16 · 10.16.1.0/24"]
            WEB["web-16 · 10.16.1.10<br/>Apache + PHP 8<br/>gs-web-16 · UFW · fail2ban"]
        end
        subgraph PRIV["subred-privada-16 · 10.16.2.0/24"]
            BD[("bd-16 · 10.16.2.10<br/>MariaDB 11.8 · LUKS2<br/>sin IP pública ni salida a Internet")]
        end
    end

    U -- "HTTPS 443" --> WEB
    A -- "SSH 22 · llave ED25519 + TOTP" --> WEB
    WEB -- "3306 · TLS 1.3 · usuario app_16" --> BD
    WEB -. "SSH por bastión (ssh -J)" .-> BD
```

| Security Group | Puerto | Origen | Motivo |
| --- | --- | --- | --- |
| `gs-web-16` | 80 / 443 | `0.0.0.0/0` | Publicación de la aplicación |
| `gs-web-16` | 22 | IP de administración `/32` | Administración por SSH |
| `gs-bd-16` | 3306 | `gs-web-16` | Solo la aplicación llega a la base de datos |
| `gs-bd-16` | 22 | `gs-web-16` | SSH por bastión |

Los dos servidores tienen además **UFW con entrada denegada por defecto** y repiten estas reglas dentro del sistema operativo (defensa en profundidad).

## Seguridad por capas

| Capa | Medidas aplicadas | Controles NIST |
| --- | --- | --- |
| **Red** | VPC con subred pública y privada; bd-16 sin IP pública ni ruta a Internet; Security Groups con origen mínimo; UFW con entrada denegada por defecto | SC-7, CM-7, AC-17 |
| **Identidad y sistema operativo** | Usuarios por rol (`adm_16`, `dev_16`, `aud_16`); sudo con comandos exactos por grupo; SSH solo con llave ED25519, sin root, con `AllowGroups` y `MaxAuthTries 3`; TOTP obligatorio para administración; fail2ban | AC-2, AC-5, AC-6, IA-2(1), IA-5, AC-7 |
| **Datos** | TLS 1.3 entre web-16 y bd-16 con certificado verificado; respaldos en un volumen LUKS2 (AES-XTS 512 bits); respaldo diario con cron y restauración probada | SC-8, SC-13, SC-28, CP-9, CP-10 |
| **Base de datos** | `app_16` con privilegios por tabla y columna, sin `ALL` ni `DELETE`; el historial de partidas, estadísticas y fichajes no se puede modificar; credenciales fuera del código | AC-3, AC-6, SI-7 |
| **Aplicación** | Consultas preparadas (PDO), token CSRF, roles verificados en el servidor, claves con bcrypt, cabeceras de seguridad, límite de solicitudes por IP y registro de cada acción | SI-10, AC-3, SC-5, AU-12 |
| **Monitoreo** | auditd sobre cuentas, sudoers, SSH y uso de sudo; revisión de registros por auditoría con comandos de solo lectura | AU-2, AU-3, AU-6, AU-9 |

## Pruebas de seguridad

Las 17 pruebas se ejecutaron sobre la infraestructura real y cada una tiene su evidencia en el sistema de gestión.

<details>
<summary><b>Ver las 17 pruebas</b></summary>
<br>

| ID | Qué se prueba | Controles | Resultado |
| --- | --- | --- | --- |
| P1 | Acceso a la aplicación desde Internet (80/443, redirección a HTTPS) | SC-7, SC-8 | ✅ Aprobada |
| P2 | Escaneo de puertos: bd-16 no es visible desde el exterior | SC-7, CM-7 | ✅ Aprobada |
| P3 | Conexión de la app a la base con su usuario propio | AC-3, AC-6 | ✅ Aprobada |
| P4 | bd-16 no tiene salida a Internet | SC-7 | ✅ Aprobada |
| P5 | SSH rechazado con contraseña, como root o con el usuario `ubuntu` | IA-2, AC-6, AC-17 | ✅ Aprobada |
| P6 | SSH de administración rechazado sin código TOTP válido | IA-2(1), AC-7 | ✅ Aprobada |
| P7 | sudo rechaza un comando no autorizado y queda registrado | AC-6, AU-12 | ✅ Aprobada |
| P8 | El volumen LUKS cerrado es ilegible | SC-28, SC-13 | ✅ Aprobada |
| P9 | Un manager no puede usar funciones de organizador | AC-3, AC-6, AU-12 | ✅ Aprobada |
| P10 | La app no puede modificar ni borrar partidas jugadas | AC-6, SI-7 | ✅ Aprobada |
| P11 | fail2ban bloquea los intentos fallidos de SSH | AC-7 | ✅ Aprobada |
| P12 | bd-16 no puede abrir SSH hacia web-16 | SC-7, CM-7 | ✅ Aprobada |
| P13 | auditd registra cambios en archivos de identidad | AU-2, AU-3, AU-12 | ✅ Aprobada |
| P14 | Restauración del respaldo cifrado en una base aparte | CP-9, CP-10 | ✅ Aprobada |
| P15 | El respaldo se ejecuta solo con cron | CP-9, AU-12 | ✅ Aprobada |
| P16 | Pruebas automáticas de la app: cabeceras, sesión, roles, CSRF, inyección SQL, XSS, concurrencia y fuerza bruta | SA-11, CA-8 | ✅ Aprobada |
| P17 | La app se conecta a bd-16 solo por TLS y verificando su certificado | SC-8, SC-13 | ✅ Aprobada |

</details>

## Uso del sistema de gestión

1. Abre **https://ti3062-16.pages.dev** y presiona **entrar**.
2. Los módulos con información del proyecto se desbloquean con el **enlace de acceso** entregado al docente. En el código solo está el hash SHA-256 de esa llave, nunca la llave.
3. Abre cada módulo desde los objetos de la habitación o desde el **menú**: Mi proyecto, Resumen, Planificación, Problemática, Análisis cloud, Controles NIST, Implementación, Validación e Informe PDF.
4. Los cambios se guardan en el navegador (IndexedDB). Si el repositorio tiene datos más nuevos, el sistema ofrece cargarlos.
5. Para respaldar o mover el proyecto usa **Exportar JSON**. Para restaurarlo usa **Importar JSON** con [`data/proyecto-16.json`](data/proyecto-16.json).
6. **Imprimir PDF** genera el documento técnico (secciones 0 a 7) desde los datos registrados, con el formato institucional de INACAP.

## Aplicación del caso: Arcana Manager

PHP 8 y MariaDB, sin frameworks. El código está en [`app/`](app/).

**Vista previa local**

- **Windows:** doble clic en `app\dev\windows\vista-previa.bat`. La primera vez descarga PHP y MariaDB oficiales (con verificación SHA-256) dentro de `app\dev\.herramientas\`, sin instalar nada en el sistema.
- **WSL o Linux:** `bash app/dev/iniciar.sh`.
- En ambos casos se abre en `http://localhost:8080`.

**Despliegue en AWS**

`app\deploy\actualizar-servidor.bat` conecta por SSH a web-16, trae la última versión desde GitHub y la instala. Si hay cambios en la base de datos, aplica también la ampliación SQL y el TLS hacia bd-16.

**Pruebas automáticas**

```bash
bash app/pruebas/reiniciar_bd.sh && python3 app/pruebas/seguridad.py
```

## Estructura del repositorio

```text
ti3062-16/
├── index.html · gestion.js       Sistema de gestión (sitio estático)
├── informe.js                    Generador del informe PDF con formato INACAP (jsPDF)
├── sala3d.js · atmosfera.js      Portada 3D del sistema (three.js)
├── _headers                      Cabeceras de seguridad en Cloudflare Pages (CSP, HSTS, X-Frame-Options)
├── data/proyecto-16.json         Datos completos del proyecto, incluidas las evidencias
├── app/                          Arcana Manager
│   ├── public/ · src/            Interfaz, lógica, simulación y repetición 3D
│   ├── sql/                      Esquema, usuario de la aplicación y sus privilegios
│   ├── deploy/                   Instalación en web-16, TLS hacia bd-16 y actualización
│   ├── dev/                      Vista previa local (Windows y WSL)
│   └── pruebas/                  Pruebas automáticas de seguridad
├── modelos/                      Escenas 3D (glTF) y scripts de Blender que las generan
├── docs/capturas/                Capturas de este README
├── fuentes/ · iconos/            Tipografías e íconos del sitio
└── vendor/                       Bibliotecas de terceros con sus licencias
```

**Seguridad del sitio de gestión:** solo HTTPS (HSTS), política CSP que permite únicamente scripts del propio sitio, y bloqueo para que no se pueda incrustar en otras páginas (`frame-ancestors 'none'`). El sitio no tiene servidor ni base de datos. Los datos son públicos por requisito de la evaluación, y las evidencias no incluyen llaves privadas, códigos QR, secretos MFA ni códigos de emergencia.

**Publicación:** Cloudflare Pages conectado a este repositorio, sin comando de compilación, con la raíz como directorio de salida. Cada commit en `main` se publica solo.

## Créditos y licencias

- **Modelos 3D de terceros:** autores y licencias en [`modelos/CREDITOS.md`](modelos/CREDITOS.md).
- **Bibliotecas:** [three.js](https://threejs.org), [jsPDF](https://github.com/parallax/jsPDF) y [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable), con sus licencias en [`vendor/`](vendor/).
- **Tipografías:** Pixelify Sans, Silkscreen y Space Grotesk (SIL Open Font License) en [`fuentes/`](fuentes/); Tahoma del proyecto Wine (LGPL) para el PDF.
- **Plantilla institucional:** gráficos de INACAP, usados solo en el informe académico.

## Autor

**Rafael Morales** · número de lista 16 · [@RafMor26](https://github.com/RafMor26)

TI3062 Seguridad de la Información · Evaluación 4: Proyecto Integrador de Seguridad en Infraestructura Cloud y Redes
INACAP sede La Serena · Docente: Daniel Ruz Moreno · Diciembre de 2026
