<?php
// Arcana Manager · plantilla de página: la app se muestra dentro del monitor CRT, en una ventana estilo Windows 98.
declare(strict_types=1);

/**
 * @param array $opc  'escena' => true muestra la entrada en 3D (solo en el inicio de sesión);
 *                    'saltar' => true la deja directamente dentro del monitor (por ejemplo tras un error);
 *                    'apagado' => true parte pegada al monitor y se aleja (al cerrar sesión).
 */
function pagina(string $titulo, string $contenido, array $opc = []): void
{
    $u = usuario();
    $aviso = $_SESSION['aviso'] ?? null;
    unset($_SESSION['aviso']);
    $nav = '';
    if ($u) {
        $enlaces = ['inicio' => 'Liga', 'equipos' => 'Equipos', 'partidas' => 'Partidas', 'fichajes' => 'Fichajes'];
        if ($u['rol'] === 'organizador') $enlaces += ['admin' => 'Admin', 'registro' => 'Registro'];
        $actual = $_GET['p'] ?? 'inicio';
        if ($actual === 'partida') $actual = 'partidas';
        foreach ($enlaces as $k => $v) {
            $nav .= '<a href="?p=' . $k . '"' . ($actual === $k ? ' class="activo" aria-current="page"' : '') . '>' . $v . '</a>';
        }
        $nav .= '<form method="post" action="?p=salir" class="salir">' . campo_csrf()
            . '<button title="Cerrar sesión">⏻ Apagar</button></form>';
    }
    $escena = !empty($opc['escena']);
    header('Content-Type: text/html; charset=utf-8');
    // Dentro del monitor: escritorio turquesa con una ventana estilo Windows 98, igual que el sistema de gestión
    $ventana = $u
        ? '<div class="ventana98"><header class="titulo98"><span class="marca"><span aria-hidden="true">◆</span> ARCANA MANAGER — ' . e($titulo) . '</span>'
            . '<span class="usuario98">' . e($u['nombre']) . ' · <b>' . e($u['rol']) . '</b></span></header>'
            . '<header class="barra"><nav aria-label="Secciones">' . $nav . '</nav></header>'
            . '<main class="cuerpo98"><h1 class="pagina98">' . e($titulo) . '</h1>'
            . ($aviso ? '<p class="mensaje ' . e($aviso[0]) . '" role="status">' . e($aviso[1]) . '</p>' : '')
            . $contenido . '</main>'
            . '<footer class="estado98"><span>Liga ficticia del MOBA “Arcana”</span><span>TI3062 · NN 16</span></footer></div>'
        : '<main class="solo-dialogo">' . ($aviso ? '<p class="mensaje ' . e($aviso[0]) . '" role="status">' . e($aviso[1]) . '</p>' : '') . $contenido . '</main>';
    echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . e($titulo) . ' · Arcana Manager</title>'
        . '<link rel="stylesheet" href="estilo.css"></head><body>'
        . ($escena ? '<div id="escena3d" class="escena3d" data-saltar="' . (empty($opc['saltar']) ? '0' : '1') . '" data-apagado="' . (empty($opc['apagado']) ? '0' : '1') . '">'
            . '<p class="pista">Haz clic en el PC para encenderlo</p>'
            . '<button type="button" class="entrar-teclado">Entrar ↵</button></div>' : '')
        . '<div class="monitor"><div class="pantalla">' . $ventana . '</div>'
        . '<div class="placa" aria-hidden="true"><span><span class="led"></span>ARCANA-16</span><span class="rejilla-vent"></span></div></div>'
        . ($escena ? '<script type="module" src="entrada.js"></script>' : '')
        . ($u ? '<script type="module" src="sistema.js"></script>' : '')
        . '</body></html>';
}

function tabla_html(array $cab, array $filas): string
{
    $h = '<table><thead><tr>';
    foreach ($cab as $c) $h .= '<th>' . e($c) . '</th>';
    $h .= '</tr></thead><tbody>';
    if (!$filas) $h .= '<tr><td colspan="' . count($cab) . '" class="vacio">Sin datos todavía</td></tr>';
    foreach ($filas as $f) {
        $h .= '<tr>';
        foreach ($f as $celda) $h .= '<td>' . $celda . '</td>';   // las celdas ya vienen escapadas
        $h .= '</tr>';
    }
    return $h . '</tbody></table>';
}

/** Escudo del equipo: color fijo por equipo e iniciales del nombre. */
function escudo(int $id, string $nombre): string
{
    $ini = '';
    foreach (preg_split('/\s+/u', $nombre) as $p) {
        if (mb_strlen($p) > 2) $ini .= mb_strtoupper(mb_substr($p, 0, 1));
    }
    return '<span class="escudo e' . ($id % 8) . '" aria-hidden="true">' . e(mb_substr($ini, 0, 2)) . '</span>';
}

function equipo_html(int $id, string $nombre): string
{
    return escudo($id, $nombre) . e($nombre);
}

function elemento(string $el): string
{
    return '<span class="elemento el-' . e($el) . '">' . e($el) . '</span>';
}
