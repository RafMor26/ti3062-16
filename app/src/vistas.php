<?php
// Arcana Manager · plantilla de página.
declare(strict_types=1);

function pagina(string $titulo, string $contenido): void
{
    $u = usuario();
    $aviso = $_SESSION['aviso'] ?? null;
    unset($_SESSION['aviso']);
    $nav = '';
    if ($u) {
        $enlaces = ['inicio' => 'Liga', 'equipos' => 'Equipos', 'partidas' => 'Partidas', 'fichajes' => 'Fichajes'];
        if ($u['rol'] === 'organizador') $enlaces['registro'] = 'Registro';
        $actual = $_GET['p'] ?? 'inicio';
        foreach ($enlaces as $k => $v) {
            $nav .= '<a href="?p=' . $k . '"' . ($actual === $k ? ' class="activo"' : '') . '>' . $v . '</a>';
        }
        $nav .= '<form method="post" action="?p=salir" class="salir">' . campo_csrf()
            . '<span>' . e($u['nombre']) . ' · <b>' . e($u['rol']) . '</b></span><button>Salir</button></form>';
    }
    header('Content-Type: text/html; charset=utf-8');
    echo '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<title>' . e($titulo) . ' · Arcana Manager</title>'
        . '<link rel="stylesheet" href="estilo.css"></head><body>'
        . '<header><a class="marca" href="?p=inicio"><span>◆</span> Arcana Manager</a><nav>' . $nav . '</nav></header><main>'
        . ($aviso ? '<p class="mensaje ' . e($aviso[0]) . '">' . e($aviso[1]) . '</p>' : '')
        . $contenido
        . '</main><footer>Liga ficticia del MOBA “Arcana” · proyecto TI3062 · NN 16</footer></body></html>';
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
