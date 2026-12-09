# Arcana Manager · vista previa local en Windows (sin AWS, sin WSL, sin instalar nada en el sistema).
# Se abre con doble clic en "vista-previa.bat". La primera vez descarga PHP y MariaDB oficiales
# (windows.php.net y mariadb.org, con verificación SHA-256) dentro de app\dev\.herramientas\,
# que no se sube al repositorio. Para borrar todo, basta con eliminar esa carpeta.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$raiz  = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$herr  = Join-Path $raiz 'app\dev\.herramientas'
$dirPhp = Join-Path $herr 'php'
$dirBd  = Join-Path $herr 'mariadb'
$datos  = Join-Path $herr 'datos'
$ini    = Join-Path $raiz 'app\dev\db.local.ini'
$PUERTO_BD = 3307                 # no choca con un MySQL/MariaDB que ya tengas en 3306
$TUBERIA   = 'ArcanaDev16'        # conexión local del administrador (root) por "named pipe"
$PUERTO_WEB = 8080
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Paso($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Descargar($url, $destino, $sha256) {
    Write-Host "   descargando $(Split-Path $url -Leaf) ..."
    Invoke-WebRequest -Uri $url -OutFile $destino -UseBasicParsing
    if ($sha256) {
        $h = (Get-FileHash $destino -Algorithm SHA256).Hash
        if ($h -ne $sha256.ToUpper()) { throw "La suma SHA-256 de $(Split-Path $destino -Leaf) no coincide; descarga corrupta." }
        Write-Host '   SHA-256 verificada.'
    }
}
function Descomprimir($zip, $destino) {
    New-Item -ItemType Directory -Force -Path $destino | Out-Null
    $ErrorActionPreference = 'Continue'
    & tar.exe -xf $zip -C $destino 2>$null
    if ($LASTEXITCODE -ne 0) { Expand-Archive -Path $zip -DestinationPath $destino -Force }
}

New-Item -ItemType Directory -Force -Path $herr | Out-Null

# 1. PHP (misma rama 8.x que usa la app; build oficial "Non Thread Safe" x64)
$php = Join-Path $dirPhp 'php.exe'
if (-not (Test-Path $php)) {
    Paso 'Instalando PHP portátil (solo la primera vez)'
    $rel = Invoke-RestMethod 'https://windows.php.net/downloads/releases/releases.json'
    $rama = $rel.PSObject.Properties.Name | Where-Object { $_ -match '^8\.\d+$' } |
            Sort-Object { [version]$_ } | Where-Object { [version]$_ -le [version]'8.4' } | Select-Object -Last 1
    $info = $rel.$rama
    $clave = $info.PSObject.Properties.Name | Where-Object { $_ -match '^nts-vs\d+-x64$' } | Select-Object -First 1
    $zipInfo = $info.$clave.zip
    $zip = Join-Path $herr 'php.zip'
    Descargar "https://windows.php.net/downloads/releases/$($zipInfo.path)" $zip $zipInfo.sha256
    Descomprimir $zip $dirPhp
    Remove-Item $zip
    Write-Host "   PHP $($info.version) listo."
}
$argsPhp = @('-n', '-d', "extension_dir=$dirPhp\ext", '-d', 'extension=pdo_mysql', '-d', 'extension=mbstring',
             '-d', 'extension=openssl', '-d', 'date.timezone=America/Santiago', '-d', 'display_errors=stderr')

# 2. MariaDB (misma serie 11.8 LTS que bd-16)
$bin = Join-Path $dirBd 'bin'
if (-not (Test-Path (Join-Path $bin 'mariadbd.exe'))) {
    Paso 'Instalando MariaDB portátil (solo la primera vez)'
    $api = Invoke-RestMethod 'https://downloads.mariadb.org/rest-api/mariadb/11.8/latest/'
    $version = $api.releases.PSObject.Properties | Select-Object -First 1
    $archivo = $version.Value.files | Where-Object { $_.file_name -match '^mariadb-[\d.]+-winx64\.zip$' } | Select-Object -First 1
    if (-not $archivo) { throw 'No encontré el ZIP de MariaDB para Windows en mariadb.org.' }
    $zip = Join-Path $herr 'mariadb.zip'
    Descargar $archivo.file_download_url $zip $archivo.checksum.sha256sum
    $tmp = Join-Path $herr '_mariadb_tmp'
    Descomprimir $zip $tmp
    Move-Item (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName $dirBd
    Remove-Item $tmp -Recurse; Remove-Item $zip
    Write-Host "   MariaDB $($version.Name) lista."
}
$cliente = Join-Path $bin 'mariadb.exe'
$comoRoot = @("--protocol=pipe", "--socket=$TUBERIA", '-uroot', '--default-character-set=utf8mb4')
function SqlRoot([string[]]$extra) {
    $ErrorActionPreference = 'Continue'      # en PowerShell 5 el stderr de un .exe no debe cortar el script
    & $cliente @comoRoot @extra 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
}

# 3. Carpeta de datos (base vacía) la primera vez
if (-not (Test-Path (Join-Path $datos 'mysql'))) {
    Paso 'Creando la carpeta de datos de MariaDB'
    $instalador = @('mariadb-install-db.exe', 'mysql_install_db.exe') | ForEach-Object { Join-Path $bin $_ } |
                  Where-Object { Test-Path $_ } | Select-Object -First 1
    $ErrorActionPreference = 'Continue'
    & $instalador "--datadir=$datos" 2>&1 | Out-Host
    $ErrorActionPreference = 'Stop'
    if ($LASTEXITCODE -ne 0) { throw 'mariadb-install-db falló.' }
}

# 4. Encender MariaDB (oculta, solo en 127.0.0.1) si no está encendida ya
$bdNuestra = $null
if (-not (SqlRoot @('-e', 'SELECT 1'))) {
    Paso 'Encendiendo MariaDB local'
    $argsBd = @('--no-defaults', "--datadir=$datos", "--port=$PUERTO_BD", '--bind-address=127.0.0.1',
                '--enable-named-pipe', "--socket=$TUBERIA", '--skip-name-resolve',
                '--character-set-server=utf8mb4', '--collation-server=utf8mb4_unicode_ci',
                "--log-error=$datos\error.log")
    $bdNuestra = Start-Process -FilePath (Join-Path $bin 'mariadbd.exe') -ArgumentList $argsBd -WindowStyle Hidden -PassThru
    $listo = $false
    for ($i = 0; $i -lt 40 -and -not $listo; $i++) { Start-Sleep -Milliseconds 500; $listo = SqlRoot @('-e', 'SELECT 1') }
    if (-not $listo) { throw "MariaDB no respondió. Revisa $datos\error.log" }
}

# 5. Base ti3062_16 con los mismos datos iniciales que bd-16 + cuentas solo locales
if (-not (SqlRoot @('-e', 'USE ti3062_16')) -or -not (Test-Path $ini)) {
    Paso 'Creando la base local ti3062_16'
    $sqlDir = (Join-Path $raiz 'app\sql') -replace '\\', '/'
    SqlRoot @('-e', 'DROP DATABASE IF EXISTS ti3062_16; DROP USER IF EXISTS app_16@127.0.0.1') | Out-Null
    if (-not (SqlRoot @('-e', "source $sqlDir/01-esquema.sql"))) { throw 'Falló 01-esquema.sql' }

    $bytes = New-Object byte[] 18; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $claveApp = ([Convert]::ToBase64String($bytes)) -replace '[/+=]', ''
    $usr = (Get-Content (Join-Path $raiz 'app\sql\02-usuario-app.sql') -Raw -Encoding UTF8) `
            -replace 'CAMBIAR_CLAVE', $claveApp -replace '10\.16\.1\.10', '127.0.0.1'
    $tmpSql = Join-Path $herr '_usuario.sql'
    [IO.File]::WriteAllText($tmpSql, $usr, $utf8)
    $ok = SqlRoot @('-e', "source $($tmpSql -replace '\\', '/')")
    Remove-Item $tmpSql
    if (-not $ok) { throw 'Falló 02-usuario-app.sql' }
    [IO.File]::WriteAllText($ini, "[bd]`nhost = `"127.0.0.1;port=$PUERTO_BD`"`nnombre = ti3062_16`nusuario = app_16`nclave = `"$claveApp`"`n", $utf8)

    $h1 = & $php @argsPhp -r "echo password_hash('organizador-local', PASSWORD_DEFAULT);"
    $h2 = & $php @argsPhp -r "echo password_hash('lobos-local', PASSWORD_DEFAULT);"
    $cuentas = @"
USE ti3062_16;
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('organizador', 'Organizador (local)', 'organizador', '$h1');
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('lobos', 'Manager de Lobos (local)', 'manager', '$h2');
UPDATE equipos SET manager_id = LAST_INSERT_ID() WHERE nombre = 'Lobos de Ceniza';
"@
    $tmpSql = Join-Path $herr '_cuentas.sql'
    [IO.File]::WriteAllText($tmpSql, $cuentas, $utf8)
    $ok = SqlRoot @('-e', "source $($tmpSql -replace '\\', '/')")
    Remove-Item $tmpSql
    if (-not $ok) { throw 'Falló la creación de cuentas locales' }
    Write-Host '   Base lista.'
}

# 5b. Ampliaciones de la base (03-*.sql en adelante): se aplican en cada inicio y se pueden repetir sin problema
Get-ChildItem (Join-Path $raiz 'app\sql') -Filter '*.sql' | Where-Object { $_.Name -notmatch '^0[12]-' } | Sort-Object Name | ForEach-Object {
    $sql = (Get-Content $_.FullName -Raw -Encoding UTF8) -replace '10\.16\.1\.10', '127.0.0.1'
    $tmpSql = Join-Path $herr '_ampliacion.sql'
    [IO.File]::WriteAllText($tmpSql, $sql, $utf8)
    $ok = SqlRoot @('-e', "source $($tmpSql -replace '\\', '/')")
    Remove-Item $tmpSql
    if (-not $ok) { throw "Falló $($_.Name)" }
}

# 6. Servidor web de PHP con los archivos del repositorio: cada cambio se ve al recargar
Paso "Vista previa en http://localhost:$PUERTO_WEB"
Write-Host '   Cuentas:  organizador / organizador-local    lobos / lobos-local'
Write-Host '   Para apagar: cierra esta ventana (o Ctrl+C).' -ForegroundColor Yellow
$env:ARCANA_INI = $ini
Start-Process "http://localhost:$PUERTO_WEB"
try {
    & $php @argsPhp -S "127.0.0.1:$PUERTO_WEB" -t (Join-Path $raiz 'app\public') (Join-Path $raiz 'app\dev\router.php')
} finally {
    if ($bdNuestra -and -not $bdNuestra.HasExited) { Stop-Process -Id $bdNuestra.Id -Force -ErrorAction SilentlyContinue }
}
