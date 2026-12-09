<?php
// Arcana Manager · núcleo: conexión, sesión, permisos, registro y utilidades.
declare(strict_types=1);

const RUTA_CONFIG = '/etc/ti3062/db.ini';   // fuera de la carpeta pública (T41)
date_default_timezone_set('America/Santiago');   // fechas de partidas y temporadas en hora de Chile

function bd(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $ini = parse_ini_file(getenv('ARCANA_INI') ?: RUTA_CONFIG, true, INI_SCANNER_RAW);
    if (!$ini || empty($ini['bd'])) throw new RuntimeException('Sin configuración de base de datos');
    $c = $ini['bd'];
    $opciones = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,      // consultas preparadas reales (RNF-03)
    ];
    // Conexión cifrada con TLS hasta bd-16 (HZ-12): con "ca" en db.ini, la app exige TLS y verifica que el
    // certificado del servidor sea el de bd-16 (sin esa verificación, alguien en medio podría hacerse pasar por la base)
    if (!empty($c['ca'])) {
        $pref = class_exists('Pdo\\Mysql') ? 'Pdo\\Mysql::ATTR_' : 'PDO::MYSQL_ATTR_';   // nombres nuevos desde PHP 8.4
        $opciones[constant($pref . 'SSL_CA')] = trim($c['ca'], '"');
        $opciones[constant($pref . 'SSL_VERIFY_SERVER_CERT')] = true;
    }
    $pdo = new PDO("mysql:host={$c['host']};dbname={$c['nombre']};charset=utf8mb4", $c['usuario'], trim($c['clave'], '"'), $opciones);
    return $pdo;
}

/** Consulta preparada: devuelve todas las filas. */
function filas(string $sql, array $p = []): array
{
    $st = bd()->prepare($sql);
    $st->execute($p);
    return $st->fetchAll();
}

function fila(string $sql, array $p = []): ?array
{
    $r = filas($sql, $p);
    return $r[0] ?? null;
}

function ejecutar(string $sql, array $p = []): int
{
    $st = bd()->prepare($sql);
    $st->execute($p);
    return $st->rowCount();
}

function e(?string $t): string
{
    return htmlspecialchars((string)$t, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// ---------- sesión ----------
function iniciar_sesion(): void
{
    session_name('arcana');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']),   // en el servidor siempre es HTTPS (el 80 redirige)
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();
    // cierre por inactividad (30 minutos) y duración máxima de la sesión (8 horas) (AC-12)
    if ((isset($_SESSION['ultimo']) && time() - $_SESSION['ultimo'] > 1800)
        || (isset($_SESSION['desde']) && time() - $_SESSION['desde'] > 8 * 3600)) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    $_SESSION['ultimo'] = time();
    $_SESSION['desde'] ??= time();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function usuario(): ?array
{
    return $_SESSION['usuario'] ?? null;
}

function ip(): string
{
    return substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45);
}

/** Toda acción relevante queda en registro_cambios (solo INSERT). */
function registrar(string $accion, string $detalle, bool $permitido, ?int $usuarioId = null): void
{
    $u = usuario();
    ejecutar(
        'INSERT INTO registro_cambios (usuario_id, accion, detalle, resultado, ip) VALUES (?, ?, ?, ?, ?)',
        [$usuarioId ?? ($u['id'] ?? null), $accion, mb_substr($detalle, 0, 255), $permitido ? 'permitido' : 'denegado', ip()]
    );
}

function exigir_sesion(): array
{
    $u = usuario();
    if (!$u) {
        header('Location: ?p=entrar');
        exit;
    }
    return $u;
}

/** Control de acceso por rol en el servidor: si no corresponde, 403 y queda registrado (P9). */
function exigir_rol(string $rol, string $accion): array
{
    $u = exigir_sesion();
    if ($u['rol'] !== $rol) {
        registrar($accion, "Rol {$u['rol']} sin permiso para esta acción", false);
        http_response_code(403);
        pagina('Acceso denegado', '<section class="tarjeta aviso"><h2>403 · Acceso denegado</h2>'
            . '<p>Tu cuenta (' . e($u['rol']) . ') no tiene permiso para esta acción. El intento quedó registrado.</p>'
            . '<p><a href="?p=inicio">Volver al inicio</a></p></section>');
        exit;
    }
    return $u;
}

const LIMITE_ACCIONES_MINUTO = 60;   // por IP: frena scripts que inundan la app de formularios (SC-5)

function exigir_post(): void
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        exit('Método no permitido');
    }
    // Cada acción deja una fila en registro_cambios: si una IP pasa del límite en el último minuto, se frena
    $n = (int)fila('SELECT COUNT(*) AS n FROM registro_cambios WHERE ip = ? AND fecha > NOW() - INTERVAL 1 MINUTE', [ip()])['n'];
    if ($n >= LIMITE_ACCIONES_MINUTO) {
        if ($n === LIMITE_ACCIONES_MINUTO) registrar('limite', 'Más de ' . LIMITE_ACCIONES_MINUTO . ' acciones en un minuto desde esta IP', false);
        http_response_code(429);
        header('Retry-After: 60');
        exit('Demasiadas solicitudes. Espera un minuto.');
    }
    $t = $_POST['csrf'] ?? '';
    if (!is_string($t) || !hash_equals($_SESSION['csrf'] ?? '', $t)) {
        registrar('csrf', 'Formulario sin token válido', false);
        http_response_code(400);
        exit('Solicitud inválida');
    }
}

function campo_csrf(): string
{
    return '<input type="hidden" name="csrf" value="' . e($_SESSION['csrf']) . '">';
}

function aviso(string $texto, string $tipo = 'ok'): void
{
    $_SESSION['aviso'] = [$tipo, $texto];
}

function ir(string $p): never
{
    header('Location: ?p=' . $p);
    exit;
}

function temporada_activa(): array
{
    return fila('SELECT * FROM temporadas WHERE activa = 1 ORDER BY id DESC LIMIT 1')
        ?? throw new RuntimeException('No hay temporada activa');
}

/** Desde cuándo y hasta cuándo se puede programar una partida: desde ahora (o el inicio de la temporada) hasta su término. */
function rango_programable(array $t): array
{
    $ahora = new DateTime('now');
    $ahora->setTime((int)$ahora->format('H'), (int)$ahora->format('i'));
    $inicio = new DateTime($t['inicio'] . ' 00:00');
    return [max($ahora, $inicio), new DateTime($t['termino'] . ' 23:59')];
}

function entero(mixed $v): int
{
    return filter_var($v, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: 0;
}
