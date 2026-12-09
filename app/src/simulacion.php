<?php
// Arcana Manager · simulación de partidas en el servidor (RNF-04).
// El resultado depende solo de la semilla guardada y de los planteles; el navegador nunca envía resultados.
declare(strict_types=1);

const CLASES_POR_ROL = [
    'superior' => ['tanque', 'luchador'],
    'jungla'   => ['luchador', 'asesino'],
    'central'  => ['mago', 'asesino'],
    'inferior' => ['tirador'],
    'soporte'  => ['soporte', 'tanque'],
];

/** El mejor jugador de cada rol del equipo (necesita uno por rol). */
function quinteto(int $equipoId): array
{
    $q = [];
    foreach (array_keys(CLASES_POR_ROL) as $rol) {
        $j = fila('SELECT id, alias, rol, habilidad FROM jugadores WHERE equipo_id = ? AND rol = ? ORDER BY habilidad DESC, id LIMIT 1', [$equipoId, $rol]);
        if (!$j) throw new RuntimeException("El equipo no tiene jugador para el rol $rol");
        $q[] = $j;
    }
    return $q;
}

/**
 * Calcula la partida completa a partir de la semilla. Es determinista: con la misma semilla y los mismos
 * planteles da siempre el mismo resultado, lo que permite verificar después que nadie alteró las estadísticas.
 */
function simular(array $partida, ?array $quintetos = null): array
{
    mt_srand((int)($partida['semilla'] % PHP_INT_MAX), MT_RAND_MT19937);
    $lados = ['azul' => (int)$partida['equipo_azul_id'], 'rojo' => (int)$partida['equipo_rojo_id']];
    $quintetos ??= ['azul' => quinteto($lados['azul']), 'rojo' => quinteto($lados['rojo'])];

    // Draft alternado azul / rojo sobre un orden de campeones barajado con la semilla.
    // Solo entran los campeones que existían al programar la partida (RF-10): agregar campeones después
    // no cambia el resultado de partidas antiguas ni su verificación (estricto: un campeón del mismo segundo no entra).
    $campeones = filas('SELECT id, nombre, clase, elemento FROM campeones WHERE creado < ? ORDER BY id', [$partida['creada']]);
    for ($i = count($campeones) - 1; $i > 0; $i--) {
        $k = mt_rand(0, $i);
        [$campeones[$i], $campeones[$k]] = [$campeones[$k], $campeones[$i]];
    }
    $usados = [];
    $draft = [];
    $orden = 1;
    for ($n = 0; $n < 5; $n++) {
        foreach (['azul', 'rojo'] as $lado) {
            $j = $quintetos[$lado][$n];
            $elegido = null;
            foreach ($campeones as $c) {
                if (!isset($usados[$c['id']]) && in_array($c['clase'], CLASES_POR_ROL[$j['rol']], true)) { $elegido = $c; break; }
            }
            if (!$elegido) foreach ($campeones as $c) if (!isset($usados[$c['id']])) { $elegido = $c; break; }
            $usados[$elegido['id']] = true;
            $draft[] = ['lado' => $lado, 'equipo_id' => $lados[$lado], 'jugador' => $j, 'campeon' => $elegido, 'orden' => $orden++,
                        'afinidad' => in_array($elegido['clase'], CLASES_POR_ROL[$j['rol']], true)];
        }
    }

    // Dracos elementales: cada uno da ventaja al equipo que lo toma
    $dracos = ['azul' => 0, 'rojo' => 0];
    $elementos = ['fuego', 'agua', 'tierra', 'aire'];
    $secuencia = [];
    for ($d = 0; $d < 4; $d++) {
        $lado = mt_rand(0, 1) ? 'azul' : 'rojo';
        $dracos[$lado]++;
        $secuencia[] = ['lado' => $lado, 'elemento' => $elementos[mt_rand(0, 3)]];
    }

    // Poder de cada lado: habilidad + afinidad del campeón + forma del día + dracos
    $poder = ['azul' => 0, 'rojo' => 0];
    foreach ($draft as &$d) {
        $d['forma'] = mt_rand(-12, 12);
        $poder[$d['lado']] += $d['jugador']['habilidad'] + ($d['afinidad'] ? 6 : 0) + $d['forma'];
    }
    unset($d);
    foreach ($dracos as $lado => $cant) $poder[$lado] += $cant * 4;
    $poder['azul'] += mt_rand(0, 9); // desempate
    $ganador = $poder['azul'] >= $poder['rojo'] ? 'azul' : 'rojo';
    $minutos = mt_rand(24, 41);

    // Estadísticas por jugador
    $stats = [];
    foreach ($draft as $d) {
        $gana = $d['lado'] === $ganador;
        $base = intdiv($d['jugador']['habilidad'], 18);
        $k = max(0, $base + mt_rand(-2, 5) + ($gana ? 2 : 0) + ($d['jugador']['rol'] === 'soporte' ? -2 : 0));
        $m = max(0, mt_rand(1, 6) + ($gana ? -1 : 2));
        $a = max(0, mt_rand(2, 10) + ($gana ? 3 : 0) + ($d['jugador']['rol'] === 'soporte' ? 4 : 0));
        $oro = 6000 + $minutos * 220 + $k * 300 + $a * 120 + mt_rand(0, 900) + ($gana ? 1500 : 0);
        $stats[] = ['jugador_id' => (int)$d['jugador']['id'], 'equipo_id' => $d['equipo_id'], 'campeon_id' => (int)$d['campeon']['id'],
                    'asesinatos' => $k, 'muertes' => $m, 'asistencias' => $a, 'oro' => $oro, 'gano' => $gana ? 1 : 0];
    }
    return ['draft' => $draft, 'stats' => $stats, 'ganador' => $ganador, 'ganador_id' => $lados[$ganador],
            'poder' => $poder, 'dracos' => $secuencia, 'minutos' => $minutos, 'quintetos' => $quintetos];
}

/** Juega la partida y guarda draft, estadísticas y puntos en una transacción. */
function jugar_partida(int $partidaId): array
{
    $pdo = bd();
    $p = fila('SELECT * FROM partidas WHERE id = ?', [$partidaId]) ?? throw new RuntimeException('Partida inexistente');
    if (fila('SELECT 1 AS x FROM estadisticas WHERE partida_id = ? LIMIT 1', [$partidaId])) {
        throw new RuntimeException('La partida ya se jugó');
    }
    $r = simular($p);
    $pdo->beginTransaction();
    try {
        foreach ($r['draft'] as $d) {
            ejecutar('INSERT INTO draft (partida_id, equipo_id, jugador_id, campeon_id, orden) VALUES (?, ?, ?, ?, ?)',
                [$partidaId, $d['equipo_id'], $d['jugador']['id'], $d['campeon']['id'], $d['orden']]);
        }
        foreach ($r['stats'] as $s) {
            ejecutar('INSERT INTO estadisticas (partida_id, jugador_id, equipo_id, campeon_id, asesinatos, muertes, asistencias, oro, gano)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [$partidaId, $s['jugador_id'], $s['equipo_id'], $s['campeon_id'], $s['asesinatos'], $s['muertes'], $s['asistencias'], $s['oro'], $s['gano']]);
        }
        ejecutar('UPDATE equipos SET puntos = puntos + 3 WHERE id = ?', [$r['ganador_id']]);
        $pdo->commit();
    } catch (Throwable $t) {
        $pdo->rollBack();
        throw $t;
    }
    return $r;
}

/** Recalcula con la semilla y compara con lo guardado: detecta cualquier alteración posterior. */
function verificar_partida(array $p): bool
{
    $guardadas = filas('SELECT jugador_id, campeon_id, asesinatos, muertes, asistencias, oro, gano FROM estadisticas WHERE partida_id = ? ORDER BY jugador_id', [$p['id']]);
    if (!$guardadas) return false;
    // Se usan los mismos jugadores que jugaron (aunque después hayan cambiado de equipo)
    $q = ['azul' => [], 'rojo' => []];
    $draft = filas('SELECT d.equipo_id, j.id, j.alias, j.rol, j.habilidad FROM draft d JOIN jugadores j ON j.id = d.jugador_id
                    WHERE d.partida_id = ? ORDER BY d.orden', [$p['id']]);
    foreach ($draft as $d) {
        $lado = (int)$d['equipo_id'] === (int)$p['equipo_azul_id'] ? 'azul' : 'rojo';
        $q[$lado][] = ['id' => $d['id'], 'alias' => $d['alias'], 'rol' => $d['rol'], 'habilidad' => $d['habilidad']];
    }
    $r = simular($p, $q);
    $calc = array_map(fn($s) => [$s['jugador_id'], $s['campeon_id'], $s['asesinatos'], $s['muertes'], $s['asistencias'], $s['oro'], $s['gano']], $r['stats']);
    usort($calc, fn($a, $b) => $a[0] <=> $b[0]);
    $guard = array_map(fn($s) => array_map('intval', array_values($s)), $guardadas);
    return $calc === $guard;
}

/**
 * MVP de la partida (RF-09): del equipo ganador, el mejor KDA = (asesinatos + asistencias) / máx(1, muertes);
 * en empate, más oro. Se calcula desde las estadísticas guardadas, así que nadie lo elige a mano.
 */
function mvp(array $stats): ?array
{
    $mejor = null;
    foreach ($stats as $s) {
        if (!(int)$s['gano']) continue;
        $s['kda'] = ((int)$s['asesinatos'] + (int)$s['asistencias']) / max(1, (int)$s['muertes']);
        if (!$mejor || $s['kda'] > $mejor['kda'] || ($s['kda'] == $mejor['kda'] && (int)$s['oro'] > (int)$mejor['oro'])) $mejor = $s;
    }
    return $mejor;
}

function mvp_partida(int $partidaId): ?array
{
    return mvp(filas('SELECT s.asesinatos, s.muertes, s.asistencias, s.oro, s.gano, j.alias, c.nombre AS campeon
                      FROM estadisticas s JOIN jugadores j ON j.id = s.jugador_id JOIN campeones c ON c.id = s.campeon_id
                      WHERE s.partida_id = ?', [$partidaId]));
}
