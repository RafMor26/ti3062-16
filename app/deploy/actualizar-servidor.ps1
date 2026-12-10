# Arcana Manager · sube la versión actual a AWS desde Windows (una sola vez por cada cambio).
# Usa los alias web-16 y bd-16 de ~/.ssh/config. Pide el código del celular en cada conexión
# (2 por cada conexión a bd-16, porque pasa por web-16) y la clave de adm_16 para sudo.
# El código no se puede repetir: si te lo rechaza, espera el siguiente (cambia cada 30 segundos).
# Si solo cambió la app (PHP, JS, modelos 3D), basta el paso 1: responde no a la pregunta de la base.
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path

function Paso($n, $t) { Write-Host "`n[$n] $t" -ForegroundColor Cyan }
function Correr([string[]]$cmd) {
    & $cmd[0] $cmd[1..($cmd.Length - 1)]
    if ($LASTEXITCODE -ne 0) { throw "Falló: $($cmd -join ' ')" }
}

try {
    Paso '1/4' 'web-16: traer la versión de GitHub e instalar la app (Apache, cabeceras, código)'
    Correr @('ssh', '-t', 'web-16', 'cd /opt/ti3062-16 && sudo git pull --ff-only && sudo bash app/deploy/instalar.sh')

    $bd = Read-Host "`n¿Hay cambios en la base de datos (app/sql) o hay que rehacer el TLS de bd-16? Si solo cambió la app, responde no (si/no)"
    if ($bd -ne 'si') { Write-Host "`nListo: la app quedó actualizada (la base no se tocó)." -ForegroundColor Green; Read-Host "`nPresiona Enter para cerrar"; exit }

    Paso '2/4' 'bd-16: copiar la ampliación de la base y el script de TLS'
    Correr @('scp', "$raiz\app\sql\03-administracion.sql", "$raiz\app\deploy\bd-tls.sh", 'bd-16:/tmp/')

    Paso '3/4' 'bd-16: permisos nuevos de app_16 (03) y conexión cifrada con TLS — anota la huella que aparece al final'
    Correr @('ssh', '-t', 'bd-16', "sed -i 's/\r$//' /tmp/03-administracion.sql /tmp/bd-tls.sh && sudo mariadb < /tmp/03-administracion.sql && sudo bash /tmp/bd-tls.sh; rm -f /tmp/03-administracion.sql /tmp/bd-tls.sh")

    Paso '4/4' 'web-16: la app se conecta a bd-16 solo por TLS — compara la huella con la del paso 3 y responde si'
    Correr @('ssh', '-t', 'web-16', 'sudo bash /opt/ti3062-16/app/deploy/web-tls.sh')

    $r = Read-Host "`n(Opcional) ¿Pedir un certificado de Let's Encrypt para quitar la advertencia del navegador? Acepta sus términos de uso (si/no)"
    if ($r -eq 'si') {
        Paso 'extra' "web-16: certificado de Let's Encrypt"
        Correr @('ssh', '-t', 'web-16', 'sudo bash /opt/ti3062-16/app/deploy/certificado.sh')
    }
    Write-Host "`nListo: el servidor quedó actualizado." -ForegroundColor Green
} catch {
    Write-Host "`n$($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'No sigas con los pasos siguientes; mándame una captura de esta ventana.' -ForegroundColor Yellow
}
Read-Host "`nPresiona Enter para cerrar"
