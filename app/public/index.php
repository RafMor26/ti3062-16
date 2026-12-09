<?php
// Arcana Manager · controlador único. Toda la lógica y las reglas de acceso viven en el servidor.
declare(strict_types=1);

require __DIR__ . '/../src/nucleo.php';
require __DIR__ . '/../src/vistas.php';
require __DIR__ . '/../src/simulacion.php';
require __DIR__ . '/../src/admin.php';

iniciar_sesion();

try {
    $p = $_GET['p'] ?? 'inicio';
    match ($p) {
        'entrar'   => entrar(),
        'salir'    => salir(),
        'inicio'   => inicio(),
        'equipos'  => equipos(),
        'partidas' => partidas(),
        'partida'  => partida(),
        'programar'=> programar(),
        'jugar'    => jugar(),
        'fichajes' => fichajes(),
        'fichar'   => fichar(),
        'registro' => registro(),
        'admin'    => admin(),
        'temporada'=> crear_temporada(),
        'cuenta'   => crear_cuenta(),
        'agente'   => crear_agente(),
        'campeon'  => crear_campeon(),
        'eliminar_temporada' => eliminar_temporada(),
        default    => (function () { http_response_code(404); pagina('No encontrado', '<section class="tarjeta"><h2>Página no encontrada</h2></section>'); })(),
    };
} catch (Throwable $t) {
    error_log('arcana: ' . $t->getMessage());
    http_response_code(500);
    pagina('Error', '<section class="tarjeta aviso"><h2>Algo salió mal</h2><p>La acción no se pudo completar. Intenta de nuevo.</p></section>');
}

// ---------- cuentas ----------
function entrar(): void
{
    if (usuario()) ir('inicio');
    $apagado = !empty($_SESSION['apagado']);
    unset($_SESSION['apagado']);
    $error = '';
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        exigir_post();
        $nombre = trim((string)($_POST['usuario'] ?? ''));
        $clave = (string)($_POST['clave'] ?? '');
        $u = fila('SELECT id, usuario, nombre, rol, hash_clave FROM usuarios WHERE usuario = ?', [mb_substr($nombre, 0, 40)]);
        // Bloqueo por intentos fallidos (AC-7): 5 desde la misma IP en 10 minutos, o 10 contra la misma cuenta
        // en 15 minutos aunque vengan de IPs distintas (ataque repartido contra una cuenta, por ejemplo organizador)
        $fallosIp = fila("SELECT COUNT(*) AS n FROM registro_cambios WHERE accion = 'entrar' AND resultado = 'denegado'
                          AND ip = ? AND fecha > NOW() - INTERVAL 10 MINUTE", [ip()])['n'];
        $fallosCuenta = $u ? fila("SELECT COUNT(*) AS n FROM registro_cambios WHERE accion = 'entrar' AND resultado = 'denegado'
                          AND usuario_id = ? AND fecha > NOW() - INTERVAL 15 MINUTE", [$u['id']])['n'] : 0;
        if ($fallosIp >= 5 || $fallosCuenta >= 10) {
            $error = 'Demasiados intentos fallidos. Espera unos minutos.';
            registrar('entrar', 'Bloqueado por intentos fallidos: ' . mb_substr($nombre, 0, 40), false, $u['id'] ?? null);
        } else {
            // Si el usuario no existe se calcula igual un hash con el mismo costo: la respuesta tarda lo mismo
            // y no se puede saber por el tiempo qué nombres de usuario existen
            $ok = $u ? password_verify($clave, $u['hash_clave']) : (password_hash($clave, PASSWORD_DEFAULT) === '');
            if ($u && $ok) {
                session_regenerate_id(true);
                unset($u['hash_clave']);
                $_SESSION['usuario'] = $u;
                $_SESSION['desde'] = time();
                $_SESSION['csrf'] = bin2hex(random_bytes(32));
                registrar('entrar', 'Inicio de sesión', true);
                ir('inicio');
            }
            registrar('entrar', 'Credenciales inválidas para: ' . mb_substr($nombre, 0, 40), false, $u['id'] ?? null);
            $error = 'Usuario o clave incorrectos.';
        }
    }
    pagina('Entrar', '<section class="tarjeta entrada"><h2>inicio_de_sesion.exe</h2>'
        . '<p class="logo"><b>ARCANA</b><i>MANAGER</i></p>'
        . '<p class="arranque">&gt; liga de managers del MOBA Arcana<br><span>&gt; conexión cifrada (HTTPS) · base de datos en red privada</span><br>&gt; identifícate<span class="cursor"></span></p>'
        . ($error ? '<p class="mensaje error" role="alert">' . e($error) . '</p>' : '')
        . '<form method="post" action="?p=entrar">' . campo_csrf()
        . '<label>Usuario <input name="usuario" autocomplete="username" required maxlength="40"></label>'
        . '<label>Clave <input name="clave" type="password" autocomplete="current-password" required></label>'
        . '<button>Entrar</button></form>'
        . '<button type="button" class="volver" title="También con la tecla Esc">◂ Volver al escritorio</button></section>', ['escena' => true, 'saltar' => $error !== '', 'apagado' => $apagado && $error === '']);
}

function salir(): void
{
    exigir_post();
    if (usuario()) registrar('salir', 'Cierre de sesión', true);
    $_SESSION = [];
    session_regenerate_id(true);
    $_SESSION['apagado'] = 1;   // la pantalla de entrada parte pegada al monitor y la cámara se aleja
    ir('entrar');
}

// ---------- vistas ----------
function inicio(): void
{
    $u = exigir_sesion();
    $t = temporada_activa();
    $tabla = filas("SELECT e.id, e.nombre, e.puntos, e.presupuesto, u.nombre AS manager,
                    (SELECT COUNT(DISTINCT s.partida_id) FROM estadisticas s WHERE s.equipo_id = e.id) AS jugadas,
                    (SELECT COUNT(DISTINCT s.partida_id) FROM estadisticas s WHERE s.equipo_id = e.id AND s.gano = 1) AS ganadas
                    FROM equipos e LEFT JOIN usuarios u ON u.id = e.manager_id
                    WHERE e.temporada_id = ? ORDER BY e.puntos DESC, ganadas DESC, e.nombre", [$t['id']]);
    $f = [];
    foreach ($tabla as $i => $e) {
        $mio = ($e['manager'] ?? null) === $u['nombre'] ? ' <span class="chip">tu equipo</span>' : '';
        $f[] = ['<span class="puesto p' . ($i + 1) . '">' . ($i + 1) . '</span>', '<a href="?p=equipos#e' . $e['id'] . '">' . equipo_html((int)$e['id'], $e['nombre']) . '</a>' . $mio, e($e['manager'] ?? '—'),
                $e['jugadas'], $e['ganadas'], $e['jugadas'] - $e['ganadas'], '<b>' . $e['puntos'] . '</b>'];
    }
    $ult = filas("SELECT p.id, a.id AS aid, a.nombre AS azul, r.id AS rid, r.nombre AS rojo, g.id AS gid, g.nombre AS ganador
                  FROM partidas p JOIN equipos a ON a.id = p.equipo_azul_id JOIN equipos r ON r.id = p.equipo_rojo_id
                  JOIN (SELECT DISTINCT partida_id, equipo_id FROM estadisticas WHERE gano = 1) w ON w.partida_id = p.id
                  JOIN equipos g ON g.id = w.equipo_id WHERE p.temporada_id = ? ORDER BY p.id DESC LIMIT 5", [$t['id']]);
    $lu = array_map(function ($r) {
        $m = mvp_partida((int)$r['id']);
        return ['<a href="?p=partida&id=' . $r['id'] . '">#' . $r['id'] . '</a>', equipo_html((int)$r['aid'], $r['azul']) . ' <i>vs</i> ' . equipo_html((int)$r['rid'], $r['rojo']),
                '🏆 ' . equipo_html((int)$r['gid'], $r['ganador']), $m ? '<span class="mvp">MVP</span> ' . e($m['alias']) : '—'];
    }, $ult);
    pagina('Liga', '<section class="tarjeta"><h2>' . e($t['nombre']) . '</h2><p class="sub">Del ' . e($t['inicio']) . ' al ' . e($t['termino'])
        . ' · victoria = 3 puntos</p>' . tabla_html(['#', 'Equipo', 'Manager', 'PJ', 'PG', 'PP', 'Pts'], $f) . '</section>'
        . '<section class="tarjeta"><h2>Últimos resultados</h2>' . tabla_html(['Partida', 'Enfrentamiento', 'Ganador', 'MVP'], $lu) . '</section>');
}

function equipos(): void
{
    $u = exigir_sesion();
    $t = temporada_activa();
    $html = '';
    foreach (filas('SELECT e.*, u.nombre AS manager FROM equipos e LEFT JOIN usuarios u ON u.id = e.manager_id WHERE e.temporada_id = ? ORDER BY e.nombre', [$t['id']]) as $e) {
        $js = filas("SELECT alias, rol, habilidad, valor FROM jugadores WHERE equipo_id = ?
                     ORDER BY FIELD(rol,'superior','jungla','central','inferior','soporte'), habilidad DESC", [$e['id']]);
        $f = array_map(fn($j) => [e($j['alias']), '<span class="rolj">' . e($j['rol']) . '</span>', $j['habilidad'], $j['valor']], $js);
        $html .= '<section class="tarjeta" id="e' . $e['id'] . '"><h2>' . equipo_html((int)$e['id'], $e['nombre'])
            . ((int)$e['manager_id'] === (int)$u['id'] ? ' <span class="chip">tu equipo</span>' : '') . '</h2>'
            . '<p class="sub">Manager: ' . e($e['manager'] ?? 'sin asignar') . ' · Presupuesto: ' . $e['presupuesto'] . ' · Puntos: ' . $e['puntos'] . '</p>'
            . tabla_html(['Jugador', 'Rol', 'Habilidad', 'Valor'], $f) . '</section>';
    }
    pagina('Equipos', '<div class="rejilla">' . $html . '</div>');
}

function partidas(): void
{
    $u = exigir_sesion();
    $t = temporada_activa();
    $ps = filas("SELECT p.id, p.programada, a.id AS aid, a.nombre AS azul, r.id AS rid, r.nombre AS rojo,
                 (SELECT COUNT(*) FROM estadisticas s WHERE s.partida_id = p.id) AS filas
                 FROM partidas p JOIN equipos a ON a.id = p.equipo_azul_id JOIN equipos r ON r.id = p.equipo_rojo_id
                 WHERE p.temporada_id = ? ORDER BY p.programada DESC, p.id DESC", [$t['id']]);
    $f = [];
    foreach ($ps as $x) {
        $estado = $x['filas'] ? '<span class="chip ok">jugada</span>' : '<span class="chip">programada</span>';
        $accion = '<a href="?p=partida&id=' . $x['id'] . '">ver</a>';
        if (!$x['filas'] && $u['rol'] === 'organizador') {
            $accion .= ' <form method="post" action="?p=jugar" class="enlinea">' . campo_csrf()
                . '<input type="hidden" name="id" value="' . $x['id'] . '"><button>Jugar</button></form>';
        }
        $f[] = ['#' . $x['id'], e($x['programada']), equipo_html((int)$x['aid'], $x['azul']) . ' <i>vs</i> ' . equipo_html((int)$x['rid'], $x['rojo']), $estado, $accion];
    }
    $form = '';
    if ($u['rol'] === 'organizador') {
        [$desde, $hasta] = rango_programable($t);
        $opc = '';
        foreach (filas('SELECT id, nombre FROM equipos WHERE temporada_id = ? ORDER BY nombre', [$t['id']]) as $e) {
            $opc .= '<option value="' . $e['id'] . '">' . e($e['nombre']) . '</option>';
        }
        $form = '<section class="tarjeta"><h2>Programar partida</h2><form method="post" action="?p=programar" class="fila">' . campo_csrf()
            . '<label>Lado azul <select name="azul" required>' . $opc . '</select></label>'
            . '<label>Lado rojo <select name="rojo" required>' . $opc . '</select></label>'
            . '<label>Fecha <input type="datetime-local" name="fecha" required min="' . $desde->format('Y-m-d\TH:i') . '" max="' . $hasta->format('Y-m-d\TH:i') . '"></label><button>Programar</button></form>'
            . '<p class="sub">Fechas desde hoy hasta el ' . $hasta->format('d-m-Y') . ' (fin de la temporada). La semilla del resultado la genera el servidor; nadie la elige ni la ve antes del partido.</p></section>';
    }
    pagina('Partidas', $form . '<section class="tarjeta"><h2>Calendario</h2>' . tabla_html(['ID', 'Fecha', 'Enfrentamiento', 'Estado', ''], $f) . '</section>');
}

function partida(): void
{
    exigir_sesion();
    $id = entero($_GET['id'] ?? 0);
    $p = fila("SELECT p.*, a.nombre AS azul, r.nombre AS rojo, u.nombre AS creador FROM partidas p
               JOIN equipos a ON a.id = p.equipo_azul_id JOIN equipos r ON r.id = p.equipo_rojo_id
               JOIN usuarios u ON u.id = p.creada_por WHERE p.id = ?", [$id]);
    if (!$p) { http_response_code(404); pagina('Partida', '<section class="tarjeta"><h2>Partida no encontrada</h2></section>'); return; }
    $st = filas("SELECT s.*, j.alias, j.rol, c.nombre AS campeon, c.clase, c.elemento FROM estadisticas s
                 JOIN jugadores j ON j.id = s.jugador_id JOIN campeones c ON c.id = s.campeon_id
                 WHERE s.partida_id = ? ORDER BY s.equipo_id = ? DESC, FIELD(j.rol,'superior','jungla','central','inferior','soporte')",
                [$id, $p['equipo_azul_id']]);
    $cab = '<section class="tarjeta"><h2>Enfrentamiento</h2>'
         . '<p class="resultado">' . equipo_html((int)$p['equipo_azul_id'], $p['azul']) . ' <span class="azul">(azul)</span> <i>vs</i> ' . equipo_html((int)$p['equipo_rojo_id'], $p['rojo']) . ' <span class="rojo">(rojo)</span></p>'
         . '<p class="sub">Programada para ' . e($p['programada']) . ' por ' . e($p['creador']) . '</p>';
    if (!$st) { pagina('Partida', $cab . '<p>Aún no se juega.</p></section>'); return; }
    $r = simular($p, recuperar_quintetos($p));
    $ok = verificar_partida($p);
    $ganador = $r['ganador'] === 'azul' ? $p['azul'] : $p['rojo'];
    $filas = [];
    $datosAnim = [];
    $m = mvp($st);
    foreach ($st as $s) {
        $lado = (int)$s['equipo_id'] === (int)$p['equipo_azul_id'] ? 'azul' : 'rojo';
        $filas[] = ['<span class="' . $lado . '">●</span> ' . e($s['alias']), '<span class="rolj">' . e($s['rol']) . '</span>', e($s['campeon']) . ' <small>' . e($s['clase']) . '</small>' . elemento($s['elemento']),
                    $s['asesinatos'] . ' / ' . $s['muertes'] . ' / ' . $s['asistencias'], number_format((int)$s['oro'], 0, ',', '.'),
                    ($s['gano'] ? '🏆' : '') . ((int)$s['jugador_id'] === (int)($m['jugador_id'] ?? 0) ? ' <span class="mvp">MVP</span>' : '')];
        $datosAnim[] = ['l' => $lado, 'k' => (int)$s['asesinatos'], 'd' => (int)$s['muertes'], 'a' => $s['alias'],
                        'c' => $s['clase'], 'e' => $s['elemento'], 'r' => $s['rol'], 'm' => (int)$s['jugador_id'] === (int)($m['jugador_id'] ?? 0)];
    }
    $dr = implode(' · ', array_map(fn($d) => '<span class="' . $d['lado'] . '">' . e($d['elemento']) . '</span>', $r['dracos']));
    $mvp = $m ? '<p class="destacado"><span class="mvp">MVP</span> <b>' . e($m['alias']) . '</b> con ' . e($m['campeon'])
        . ' · ' . $m['asesinatos'] . '/' . $m['muertes'] . '/' . $m['asistencias'] . ' (KDA ' . number_format($m['kda'], 1, ',', '.') . ')'
        . ' · ' . number_format((int)$m['oro'], 0, ',', '.') . ' de oro</p>' : '';
    pagina('Partida #' . $p['id'], $cab
        . '<p class="resultado">Ganó <b>' . e($ganador) . '</b> en ' . $r['minutos'] . ' minutos · Dracos: ' . $dr . '</p>'
        . $mvp
        . '<div id="arena3d" data-id="' . (int)$p['id'] . '" data-azul="' . e($p['azul']) . '" data-rojo="' . e($p['rojo']) . '" data-partida="' . e(json_encode($datosAnim)) . '" data-ganador="' . e($r['ganador']) . '"'
        . ' data-minutos="' . (int)$r['minutos'] . '" data-dracos="' . e(json_encode(array_map(fn($d) => ['lado' => $d['lado'], 'elemento' => $d['elemento']], $r['dracos']))) . '"></div>'
        . '<canvas id="mapa" width="520" height="260" data-partida="' . e(json_encode($datosAnim)) . '" data-ganador="' . e($r['ganador']) . '"></canvas>'
        . tabla_html(['Jugador', 'Rol', 'Campeón', 'K / D / A', 'Oro', ''], $filas)
        . '<p class="verificacion ' . ($ok ? 'ok' : 'error') . '">' . ($ok
            ? '✔ Resultado verificado: recalculado con la semilla del servidor, coincide con lo guardado.'
            : '✖ El resultado guardado NO coincide con la semilla: posible alteración.') . '</p></section>'
        . '<script src="animacion.js"></script><script type="module" src="arena3d.js"></script>');
}

/** Planteles que realmente jugaron (desde el draft guardado). */
function recuperar_quintetos(array $p): array
{
    $q = ['azul' => [], 'rojo' => []];
    foreach (filas('SELECT d.equipo_id, j.id, j.alias, j.rol, j.habilidad FROM draft d JOIN jugadores j ON j.id = d.jugador_id
                    WHERE d.partida_id = ? ORDER BY d.orden', [$p['id']]) as $d) {
        $q[(int)$d['equipo_id'] === (int)$p['equipo_azul_id'] ? 'azul' : 'rojo'][] = ['id' => $d['id'], 'alias' => $d['alias'], 'rol' => $d['rol'], 'habilidad' => $d['habilidad']];
    }
    return $q;
}

function fichajes(): void
{
    $u = exigir_sesion();
    $t = temporada_activa();
    $mio = fila('SELECT * FROM equipos WHERE manager_id = ? AND temporada_id = ?', [$u['id'], $t['id']]);
    $libres = filas('SELECT id, alias, rol, habilidad, valor FROM jugadores WHERE equipo_id IS NULL ORDER BY valor DESC');
    $f = [];
    foreach ($libres as $j) {
        $btn = '';
        if ($mio) {
            $btn = '<form method="post" action="?p=fichar" class="enlinea">' . campo_csrf()
                . '<input type="hidden" name="jugador" value="' . $j['id'] . '"><button'
                . ($mio['presupuesto'] < $j['valor'] ? ' disabled title="Presupuesto insuficiente"' : '') . '>Fichar</button></form>';
        }
        $f[] = [e($j['alias']), e($j['rol']), $j['habilidad'], $j['valor'], $btn];
    }
    $hist = filas('SELECT f.fecha, j.alias, d.nombre AS destino, f.monto, u.nombre AS quien FROM fichajes f
                   JOIN jugadores j ON j.id = f.jugador_id JOIN equipos d ON d.id = f.equipo_destino_id
                   JOIN usuarios u ON u.id = f.usuario_id ORDER BY f.id DESC LIMIT 20');
    $h = array_map(fn($x) => [e($x['fecha']), e($x['alias']), e($x['destino']), $x['monto'], e($x['quien'])], $hist);
    $info = $mio ? '<p class="sub">Tu equipo: <b>' . e($mio['nombre']) . '</b> · presupuesto disponible: <b>' . $mio['presupuesto'] . '</b></p>'
                 : '<p class="sub">Solo los managers pueden fichar para su propio equipo.</p>';
    pagina('Fichajes', '<section class="tarjeta"><h2>Agentes libres</h2>' . $info . tabla_html(['Jugador', 'Rol', 'Habilidad', 'Valor', ''], $f) . '</section>'
        . '<section class="tarjeta"><h2>Historial de fichajes</h2>' . tabla_html(['Fecha', 'Jugador', 'Equipo', 'Monto', 'Realizado por'], $h) . '</section>');
}

function registro(): void
{
    exigir_rol('organizador', 'ver_registro');
    $r = filas('SELECT r.fecha, u.usuario, r.accion, r.detalle, r.resultado, r.ip FROM registro_cambios r
                LEFT JOIN usuarios u ON u.id = r.usuario_id ORDER BY r.id DESC LIMIT 100');
    $f = array_map(fn($x) => [e($x['fecha']), e($x['usuario'] ?? '—'), e($x['accion']), e($x['detalle']),
        '<span class="chip ' . ($x['resultado'] === 'permitido' ? 'ok' : 'mal') . '">' . e($x['resultado']) . '</span>', e($x['ip'])], $r);
    pagina('Registro', '<section class="tarjeta"><h2>Registro de cambios</h2><p class="sub">Últimas 100 acciones. La app solo puede agregar filas: no puede modificarlas ni borrarlas.</p>'
        . tabla_html(['Fecha', 'Usuario', 'Acción', 'Detalle', 'Resultado', 'IP'], $f) . '</section>');
}

// ---------- acciones ----------
function programar(): void
{
    $u = exigir_rol('organizador', 'programar_partida');   // un manager recibe 403 (P9)
    exigir_post();
    $t = temporada_activa();
    $azul = entero($_POST['azul'] ?? 0);
    $rojo = entero($_POST['rojo'] ?? 0);
    $fecha = DateTime::createFromFormat('!Y-m-d\TH:i', (string)($_POST['fecha'] ?? ''));
    $validos = array_column(filas('SELECT id FROM equipos WHERE temporada_id = ?', [$t['id']]), 'id');
    if (!$fecha || $azul === $rojo || !in_array($azul, $validos, true) || !in_array($rojo, $validos, true)) {
        aviso('Datos inválidos: elige dos equipos distintos y una fecha.', 'error');
        ir('partidas');
    }
    // La fecha no puede haber pasado y debe caer dentro de la temporada activa (la regla vale en el servidor, no solo en el formulario)
    [$desde, $hasta] = rango_programable($t);
    if ($fecha < $desde || $fecha > $hasta) {
        registrar('programar_partida', 'Fecha fuera de rango: ' . $fecha->format('Y-m-d H:i'), false);
        aviso('Fecha inválida: debe ser desde ahora (' . $desde->format('d-m-Y H:i') . ') hasta el término de la temporada (' . $hasta->format('d-m-Y') . ').', 'error');
        ir('partidas');
    }
    ejecutar('INSERT INTO partidas (temporada_id, equipo_azul_id, equipo_rojo_id, programada, semilla, creada_por) VALUES (?, ?, ?, ?, ?, ?)',
        [$t['id'], $azul, $rojo, $fecha->format('Y-m-d H:i:00'), random_int(1, 2 ** 52), $u['id']]);
    $id = (int)bd()->lastInsertId();
    registrar('programar_partida', "Partida #$id: equipo $azul vs equipo $rojo", true);
    aviso("Partida #$id programada.");
    ir('partidas');
}

function jugar(): void
{
    exigir_rol('organizador', 'jugar_partida');
    exigir_post();
    $id = entero($_POST['id'] ?? 0);
    try {
        $r = jugar_partida($id);
        registrar('jugar_partida', "Partida #$id calculada en el servidor; ganó el lado {$r['ganador']}", true);
        aviso("Partida #$id jugada.");
        header('Location: ?p=partida&id=' . $id);
        exit;
    } catch (RuntimeException $x) {
        registrar('jugar_partida', "Partida #$id: " . $x->getMessage(), false);
        aviso($x->getMessage(), 'error');
        ir('partidas');
    }
}

function fichar(): void
{
    $u = exigir_rol('manager', 'fichar');
    exigir_post();
    $t = temporada_activa();
    $mio = fila('SELECT * FROM equipos WHERE manager_id = ? AND temporada_id = ?', [$u['id'], $t['id']]);
    $jid = entero($_POST['jugador'] ?? 0);
    $j = fila('SELECT * FROM jugadores WHERE id = ? AND equipo_id IS NULL', [$jid]);
    if (!$mio || !$j) {
        registrar('fichar', "Fichaje inválido del jugador $jid", false);
        aviso('Ese jugador no está disponible.', 'error');
        ir('fichajes');
    }
    $pdo = bd();
    $pdo->beginTransaction();
    try {
        // Actualizaciones condicionadas: si otro manager lo fichó antes o no alcanza el presupuesto, no se hace nada
        $a = ejecutar('UPDATE jugadores SET equipo_id = ? WHERE id = ? AND equipo_id IS NULL', [$mio['id'], $jid]);
        $b = ejecutar('UPDATE equipos SET presupuesto = presupuesto - ? WHERE id = ? AND presupuesto >= ?', [$j['valor'], $mio['id'], $j['valor']]);
        if ($a !== 1 || $b !== 1) throw new RuntimeException('Sin presupuesto o jugador no disponible');
        ejecutar('INSERT INTO fichajes (temporada_id, jugador_id, equipo_origen_id, equipo_destino_id, monto, usuario_id) VALUES (?, ?, NULL, ?, ?, ?)',
            [$t['id'], $jid, $mio['id'], $j['valor'], $u['id']]);
        $pdo->commit();
    } catch (Throwable $x) {
        $pdo->rollBack();
        if ($x instanceof PDOException) throw $x;   // los errores de la base no se muestran al usuario
        registrar('fichar', "{$j['alias']}: " . $x->getMessage(), false);
        aviso($x->getMessage(), 'error');
        ir('fichajes');
    }
    registrar('fichar', "{$j['alias']} a {$mio['nombre']} por {$j['valor']}", true);
    aviso("{$j['alias']} se unió a {$mio['nombre']}.");
    ir('fichajes');
}
