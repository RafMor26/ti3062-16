<?php
// Arcana Manager · panel del organizador: temporadas (RF-06) y administración de la liga (RF-10).
// Todo pasa por exigir_rol('organizador'): un manager recibe 403 y el intento queda en registro_cambios.
declare(strict_types=1);

const ROLES_JUGADOR = ['superior', 'jungla', 'central', 'inferior', 'soporte'];
const CLASES = ['tanque', 'luchador', 'asesino', 'mago', 'tirador', 'soporte'];
const ELEMENTOS = ['fuego', 'agua', 'tierra', 'aire'];

function opciones(array $valores, array $etiquetas = []): string
{
    $h = '';
    foreach ($valores as $i => $v) $h .= '<option value="' . e((string)$v) . '">' . e((string)($etiquetas[$i] ?? $v)) . '</option>';
    return $h;
}

function admin(): void
{
    exigir_rol('organizador', 'ver_admin');
    $t = temporada_activa();

    // --- Temporadas
    $ts = filas("SELECT t.*,
                 (SELECT COUNT(*) FROM partidas p WHERE p.temporada_id = t.id) AS programadas,
                 (SELECT COUNT(*) FROM fichajes f WHERE f.temporada_id = t.id) AS fichajes,
                 (SELECT COUNT(DISTINCT s.partida_id) FROM estadisticas s JOIN partidas p ON p.id = s.partida_id WHERE p.temporada_id = t.id) AS jugadas,
                 (SELECT e.nombre FROM equipos e WHERE e.temporada_id = t.id AND e.puntos > 0 ORDER BY e.puntos DESC, e.nombre LIMIT 1) AS lider
                 FROM temporadas t ORDER BY t.id DESC");
    $hayOtra = count($ts) > 1;
    $ft = array_map(fn($x) => [e($x['nombre']), e($x['inicio']) . ' → ' . e($x['termino']), $x['presupuesto_inicial'],
        $x['jugadas'] . ' / ' . $x['programadas'], e($x['lider'] ?? '—'),
        $x['activa'] ? '<span class="chip ok">activa</span>' : '<span class="chip">cerrada</span>',
        ($hayOtra && !$x['programadas'] && !$x['fichajes'])
            ? '<form method="post" action="?p=eliminar_temporada" class="enlinea" data-confirmar="¿Eliminar la temporada «' . e($x['nombre']) . '»? No se puede deshacer.">'
              . campo_csrf() . '<input type="hidden" name="id" value="' . $x['id'] . '"><button class="peligro">Eliminar</button></form>'
            : '<span class="sub" title="Tiene partidas o fichajes: se conserva como historial">historial</span>'], $ts);
    $html = '<section class="tarjeta"><h2>Temporadas</h2>'
        . '<p class="sub">Al crear una temporada nueva, la actual se cierra y los equipos pasan a la nueva con su plantel y su manager, '
        . 'con el presupuesto reiniciado y 0 puntos. Antes hay que jugar las partidas pendientes. '
        . 'Solo se puede eliminar una temporada <b>sin partidas ni fichajes</b> (por ejemplo, creada por error): los resultados nunca se borran.</p>'
        . tabla_html(['Temporada', 'Fechas', 'Presupuesto', 'Jugadas', 'Líder', 'Estado', ''], $ft)
        . '<form method="post" action="?p=temporada" class="fila">' . campo_csrf()
        . '<label>Nombre <input name="nombre" required minlength="3" maxlength="80" placeholder="Temporada 2: ..."></label>'
        . '<label>Inicio <input type="date" name="inicio" required min="' . date('Y-m-d') . '"></label>'
        . '<label>Término <input type="date" name="termino" required min="' . date('Y-m-d', strtotime('+1 day')) . '"></label>'
        . '<label>Presupuesto inicial <input type="number" name="presupuesto" required min="100" max="100000" value="' . (int)$t['presupuesto_inicial'] . '"></label>'
        . '<button>Crear temporada</button></form></section>';

    // --- Cuentas de manager
    $cs = filas("SELECT u.usuario, u.nombre, e.nombre AS equipo, e.id AS eid FROM usuarios u
                 LEFT JOIN equipos e ON e.manager_id = u.id AND e.temporada_id = ? WHERE u.rol = 'manager' ORDER BY u.nombre", [$t['id']]);
    $fc = array_map(fn($x) => [e($x['usuario']), e($x['nombre']), $x['equipo'] ? equipo_html((int)$x['eid'], $x['equipo']) : '—'], $cs);
    $libres = filas('SELECT id, nombre FROM equipos WHERE temporada_id = ? AND manager_id IS NULL ORDER BY nombre', [$t['id']]);
    $formCuenta = $libres
        ? '<form method="post" action="?p=cuenta" class="fila" autocomplete="off">' . campo_csrf()
          . '<label>Usuario <input name="usuario" required pattern="[a-z0-9_.\-]{3,40}" maxlength="40" title="3 a 40: minúsculas, números, punto, guion o guion bajo"></label>'
          . '<label>Nombre <input name="nombre" required minlength="3" maxlength="80"></label>'
          . '<label>Clave inicial <input type="password" name="clave" required minlength="10" maxlength="72" autocomplete="new-password"></label>'
          . '<label>Equipo <select name="equipo" required>' . opciones(array_column($libres, 'id'), array_column($libres, 'nombre')) . '</select></label>'
          . '<button>Crear cuenta</button></form>'
        : '<p class="sub">Todos los equipos de la temporada ya tienen manager.</p>';
    $html .= '<section class="tarjeta"><h2>Cuentas de manager</h2>'
        . '<p class="sub">La app solo puede crear cuentas de <b>manager</b>: no tiene permiso sobre la columna del rol en la base de datos. '
        . 'La clave se guarda cifrada (hash): mínimo 10 caracteres, sin secuencias, sin el usuario o el nombre y fuera de la lista de claves comunes.</p>'
        . tabla_html(['Usuario', 'Nombre', 'Equipo'], $fc) . $formCuenta . '</section>';

    // --- Agentes libres
    $n = fila('SELECT COUNT(*) AS n FROM jugadores WHERE equipo_id IS NULL')['n'];
    $html .= '<section class="tarjeta"><h2>Agentes libres</h2>'
        . '<p class="sub">Hay ' . $n . ' jugadores sin equipo; los managers los ven en <a href="?p=fichajes">Fichajes</a>.</p>'
        . '<form method="post" action="?p=agente" class="fila">' . campo_csrf()
        . '<label>Alias <input name="alias" required minlength="2" maxlength="30"></label>'
        . '<label>Rol <select name="rol" required>' . opciones(ROLES_JUGADOR) . '</select></label>'
        . '<label>Habilidad <input type="number" name="habilidad" required min="1" max="100" value="60"></label>'
        . '<label>Valor <input type="number" name="valor" required min="1" max="100000" value="150"></label>'
        . '<button>Agregar agente</button></form></section>';

    // --- Campeones
    $cps = filas('SELECT nombre, clase, elemento FROM campeones ORDER BY nombre');
    $fcp = array_map(fn($x) => [e($x['nombre']), e($x['clase']), elemento($x['elemento'])], $cps);
    $html .= '<section class="tarjeta"><h2>Campeones (' . count($cps) . ')</h2>'
        . '<p class="sub">Un campeón nuevo entra en las partidas que se programen desde ahora; las anteriores no cambian y siguen verificándose con su semilla.</p>'
        . '<form method="post" action="?p=campeon" class="fila">' . campo_csrf()
        . '<label>Nombre <input name="nombre" required minlength="2" maxlength="30"></label>'
        . '<label>Clase <select name="clase" required>' . opciones(CLASES) . '</select></label>'
        . '<label>Elemento <select name="elemento" required>' . opciones(ELEMENTOS) . '</select></label>'
        . '<button>Agregar campeón</button></form>'
        . tabla_html(['Campeón', 'Clase', 'Elemento'], $fcp) . '</section>';

    pagina('Administración', $html);
}

/**
 * Política de claves (IA-5, siguiendo NIST SP 800-63B): largo mínimo y rechazo de claves obvias,
 * sin exigir mezclas raras de símbolos. Devuelve el motivo del rechazo o '' si la clave sirve.
 */
function motivo_clave_debil(string $clave, string $usuario, string $nombre): string
{
    $c = mb_strtolower($clave);
    if (mb_strlen($clave) < 10) return 'la clave debe tener al menos 10 caracteres';
    if (strlen($clave) > 72) return 'la clave puede tener como máximo 72 caracteres';   // límite de bcrypt
    if (count(array_unique(mb_str_split($c))) < 4) return 'la clave repite casi siempre los mismos caracteres';
    if (str_contains('01234567890123456789', $c) || str_contains('abcdefghijklmnopqrstuvwxyz', $c) || str_contains('qwertyuiopasdfghjklzxcvbnm', $c)) {
        return 'la clave es una secuencia de teclado';
    }
    foreach (array_filter([mb_strtolower($usuario), ...preg_split('/\s+/u', mb_strtolower($nombre))], fn($x) => mb_strlen($x) >= 4) as $parte) {
        if (str_contains($c, $parte)) return 'la clave no puede contener el usuario ni el nombre';
    }
    $comunes = ['password', 'password1', 'contraseña', 'contrasena', 'iloveyou', 'qwerty123', '1q2w3e4r5t', 'arcana123', 'arcanamanager', 'liga12345', 'manager123', 'organizador', 'administrador'];
    if (in_array($c, $comunes, true)) return 'la clave está en la lista de claves comunes';
    return '';
}

/** Texto del formulario: recortado, con largo entre $min y $max; '' si no cumple. */
function texto(string $campo, int $min, int $max): string
{
    $v = trim((string)($_POST[$campo] ?? ''));
    $l = mb_strlen($v);
    return ($l >= $min && $l <= $max && !preg_match('/[\x00-\x1F<>]/u', $v)) ? $v : '';
}

function rechazar(string $accion, string $mensaje): never
{
    registrar($accion, $mensaje, false);
    aviso($mensaje, 'error');
    ir('admin');
}

function crear_temporada(): void
{
    exigir_rol('organizador', 'crear_temporada');
    exigir_post();
    $t = temporada_activa();
    $nombre = texto('nombre', 3, 80);
    $ini = DateTime::createFromFormat('!Y-m-d', (string)($_POST['inicio'] ?? ''));
    $fin = DateTime::createFromFormat('!Y-m-d', (string)($_POST['termino'] ?? ''));
    $presupuesto = filter_var($_POST['presupuesto'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 100, 'max_range' => 100000]]);
    if ($nombre === '' || !$ini || !$fin || $fin <= $ini || $presupuesto === false) {
        rechazar('crear_temporada', 'Datos inválidos: nombre de 3 a 80 caracteres, término posterior al inicio y presupuesto entre 100 y 100000.');
    }
    if ($ini < new DateTime('today')) rechazar('crear_temporada', 'La fecha de inicio ya pasó: la temporada debe comenzar hoy o después.');
    if (fila('SELECT 1 AS x FROM temporadas WHERE nombre = ?', [$nombre])) rechazar('crear_temporada', 'Ya existe una temporada con ese nombre.');
    $pend = fila('SELECT COUNT(*) AS n FROM partidas p WHERE p.temporada_id = ? AND NOT EXISTS (SELECT 1 FROM estadisticas s WHERE s.partida_id = p.id)', [$t['id']])['n'];
    if ($pend > 0) rechazar('crear_temporada', "Quedan $pend partidas sin jugar en la temporada actual: juégalas antes de cerrarla.");

    $pdo = bd();
    $pdo->beginTransaction();
    try {
        // Primero se cierra la temporada actual con una actualización condicionada: si dos pestañas crean
        // temporadas al mismo tiempo, solo la primera la cierra y la otra se cancela (no quedan dos activas)
        if (ejecutar('UPDATE temporadas SET activa = 0 WHERE id = ? AND activa = 1', [$t['id']]) !== 1) {
            throw new RuntimeException('La temporada actual acaba de cambiar; recarga e intenta de nuevo');
        }
        ejecutar('INSERT INTO temporadas (nombre, inicio, termino, presupuesto_inicial, activa) VALUES (?, ?, ?, ?, 1)',
            [$nombre, $ini->format('Y-m-d'), $fin->format('Y-m-d'), $presupuesto]);
        $nueva = (int)$pdo->lastInsertId();
        foreach (filas('SELECT id, nombre, manager_id FROM equipos WHERE temporada_id = ? ORDER BY id', [$t['id']]) as $e) {
            ejecutar('INSERT INTO equipos (temporada_id, manager_id, nombre, presupuesto) VALUES (?, ?, ?, ?)',
                [$nueva, $e['manager_id'], $e['nombre'], $presupuesto]);
            ejecutar('UPDATE jugadores SET equipo_id = ? WHERE equipo_id = ?', [(int)$pdo->lastInsertId(), $e['id']]);
        }
        $pdo->commit();
    } catch (Throwable $x) {
        $pdo->rollBack();
        if ($x instanceof PDOException) throw $x;   // los errores de la base no se muestran al usuario
        rechazar('crear_temporada', $x->getMessage());
    }
    registrar('crear_temporada', "Temporada #$nueva \"$nombre\" creada; se cerró \"{$t['nombre']}\"", true);
    aviso("Temporada \"$nombre\" creada y activa.");
    ir('admin');
}

/**
 * Elimina una temporada sin partidas ni fichajes (por ejemplo, creada por error).
 * La base lo garantiza por su cuenta: partidas, fichajes y estadísticas apuntan a la temporada y a sus equipos
 * con claves foráneas, así que una temporada con historial no se puede borrar aunque la app lo intentara.
 * Si era la activa, vuelve a quedar activa la anterior y los jugadores regresan a sus equipos de esa temporada.
 */
function eliminar_temporada(): void
{
    exigir_rol('organizador', 'eliminar_temporada');
    exigir_post();
    $id = entero($_POST['id'] ?? 0);
    $t = fila('SELECT * FROM temporadas WHERE id = ?', [$id]);
    if (!$t) rechazar('eliminar_temporada', 'Esa temporada no existe.');
    $uso = fila('SELECT (SELECT COUNT(*) FROM partidas WHERE temporada_id = ?) AS p, (SELECT COUNT(*) FROM fichajes WHERE temporada_id = ?) AS f', [$id, $id]);
    if ($uso['p'] || $uso['f']) {
        rechazar('eliminar_temporada', "«{$t['nombre']}» tiene {$uso['p']} partidas y {$uso['f']} fichajes: se conserva como historial y no se puede eliminar.");
    }
    $otra = fila('SELECT * FROM temporadas WHERE id <> ? ORDER BY activa DESC, id DESC LIMIT 1', [$id]);
    if (!$otra) rechazar('eliminar_temporada', 'La liga necesita al menos una temporada.');

    $pdo = bd();
    $pdo->beginTransaction();
    try {
        if ($t['activa']) {
            // Los jugadores vuelven al equipo del mismo nombre en la temporada que se reactiva (y su manager, si ese equipo no tenía)
            foreach (filas('SELECT id, nombre, manager_id FROM equipos WHERE temporada_id = ?', [$id]) as $e) {
                $dest = fila('SELECT id, manager_id FROM equipos WHERE temporada_id = ? AND nombre = ?', [$otra['id'], $e['nombre']]);
                if (!$dest) throw new RuntimeException("El equipo {$e['nombre']} no existe en «{$otra['nombre']}»");
                ejecutar('UPDATE jugadores SET equipo_id = ? WHERE equipo_id = ?', [$dest['id'], $e['id']]);
                if ($e['manager_id'] && !$dest['manager_id']
                    && !fila('SELECT 1 AS x FROM equipos WHERE temporada_id = ? AND manager_id = ?', [$otra['id'], $e['manager_id']])) {
                    ejecutar('UPDATE equipos SET manager_id = ? WHERE id = ?', [$e['manager_id'], $dest['id']]);
                }
            }
            ejecutar('UPDATE temporadas SET activa = (id = ?) WHERE id IN (?, ?)', [$otra['id'], $otra['id'], $id]);
        } elseif (fila('SELECT 1 AS x FROM jugadores j JOIN equipos e ON e.id = j.equipo_id WHERE e.temporada_id = ? LIMIT 1', [$id])) {
            throw new RuntimeException('Esa temporada todavía tiene jugadores en sus equipos');
        }
        ejecutar('DELETE FROM equipos WHERE temporada_id = ?', [$id]);
        ejecutar('DELETE FROM temporadas WHERE id = ?', [$id]);
        $pdo->commit();
    } catch (Throwable $x) {
        $pdo->rollBack();
        if ($x instanceof PDOException) throw $x;   // los errores de la base no se muestran al usuario
        rechazar('eliminar_temporada', $x->getMessage());
    }
    registrar('eliminar_temporada', "Temporada #$id «{$t['nombre']}» eliminada" . ($t['activa'] ? "; vuelve a estar activa «{$otra['nombre']}»" : ''), true);
    aviso("Temporada «{$t['nombre']}» eliminada." . ($t['activa'] ? " Vuelve a estar activa «{$otra['nombre']}»." : ''));
    ir('admin');
}

function crear_cuenta(): void
{
    exigir_rol('organizador', 'crear_cuenta');
    exigir_post();
    $t = temporada_activa();
    $usuario = (string)($_POST['usuario'] ?? '');
    $nombre = texto('nombre', 3, 80);
    $clave = (string)($_POST['clave'] ?? '');
    $equipo = entero($_POST['equipo'] ?? 0);
    if (!preg_match('/^[a-z0-9_.\-]{3,40}$/', $usuario) || $nombre === '') {
        rechazar('crear_cuenta', 'Datos inválidos: usuario de 3 a 40 caracteres en minúsculas y nombre de 3 a 80.');
    }
    if (($motivo = motivo_clave_debil($clave, $usuario, $nombre)) !== '') rechazar('crear_cuenta', "Clave rechazada: $motivo.");
    if (fila('SELECT 1 AS x FROM usuarios WHERE usuario = ?', [$usuario])) rechazar('crear_cuenta', "El usuario $usuario ya existe.");
    $e = fila('SELECT id, nombre FROM equipos WHERE id = ? AND temporada_id = ? AND manager_id IS NULL', [$equipo, $t['id']]);
    if (!$e) rechazar('crear_cuenta', 'Ese equipo no existe o ya tiene manager.');

    $pdo = bd();
    $pdo->beginTransaction();
    try {
        // Sin columna rol: la base la deja en 'manager' por defecto y la app no tiene permiso para cambiarla
        ejecutar('INSERT INTO usuarios (usuario, nombre, hash_clave) VALUES (?, ?, ?)', [$usuario, $nombre, password_hash($clave, PASSWORD_DEFAULT)]);
        $id = (int)$pdo->lastInsertId();
        if (ejecutar('UPDATE equipos SET manager_id = ? WHERE id = ? AND manager_id IS NULL', [$id, $e['id']]) !== 1) {
            throw new RuntimeException('El equipo acaba de recibir otro manager');
        }
        $pdo->commit();
    } catch (Throwable $x) {
        $pdo->rollBack();
        if ($x instanceof PDOException) throw $x;   // los errores de la base no se muestran al usuario
        rechazar('crear_cuenta', $x->getMessage());
    }
    registrar('crear_cuenta', "Cuenta de manager $usuario para {$e['nombre']}", true);   // la clave nunca se registra
    aviso("Cuenta $usuario creada como manager de {$e['nombre']}.");
    ir('admin');
}

function crear_agente(): void
{
    exigir_rol('organizador', 'crear_agente');
    exigir_post();
    $alias = texto('alias', 2, 30);
    $rol = (string)($_POST['rol'] ?? '');
    $hab = filter_var($_POST['habilidad'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100]]);
    $valor = filter_var($_POST['valor'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 100000]]);
    if ($alias === '' || !in_array($rol, ROLES_JUGADOR, true) || $hab === false || $valor === false) {
        rechazar('crear_agente', 'Datos inválidos: alias de 2 a 30 caracteres, un rol válido, habilidad 1-100 y valor 1-100000.');
    }
    if (fila('SELECT 1 AS x FROM jugadores WHERE alias = ?', [$alias])) rechazar('crear_agente', "Ya existe un jugador con el alias $alias.");
    ejecutar('INSERT INTO jugadores (equipo_id, alias, rol, habilidad, valor) VALUES (NULL, ?, ?, ?, ?)', [$alias, $rol, $hab, $valor]);
    registrar('crear_agente', "Agente libre $alias ($rol, habilidad $hab, valor $valor)", true);
    aviso("$alias ya está disponible en Fichajes.");
    ir('admin');
}

function crear_campeon(): void
{
    exigir_rol('organizador', 'crear_campeon');
    exigir_post();
    $nombre = texto('nombre', 2, 30);
    $clase = (string)($_POST['clase'] ?? '');
    $elem = (string)($_POST['elemento'] ?? '');
    if ($nombre === '' || !in_array($clase, CLASES, true) || !in_array($elem, ELEMENTOS, true)) {
        rechazar('crear_campeon', 'Datos inválidos: nombre de 2 a 30 caracteres, clase y elemento válidos.');
    }
    if (fila('SELECT 1 AS x FROM campeones WHERE nombre = ?', [$nombre])) rechazar('crear_campeon', "El campeón $nombre ya existe.");
    ejecutar('INSERT INTO campeones (nombre, clase, elemento) VALUES (?, ?, ?)', [$nombre, $clase, $elem]);
    registrar('crear_campeon', "Campeón $nombre ($clase, $elem)", true);
    aviso("$nombre se agregó a los campeones.");
    ir('admin');
}
