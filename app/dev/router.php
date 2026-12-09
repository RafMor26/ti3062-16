<?php
// Arcana Manager · enrutador SOLO para la vista previa local (php -S). En el servidor no se usa.
// Sirve desde la raíz del repositorio las piezas que en web-16 copia instalar.sh (motor 3D, atmósfera y fuentes).
$ruta = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$raiz = dirname(__DIR__, 2);
$compartidos = ['#^/vendor/three\.min\.js$#' => '/vendor/three.min.js', '#^/atmosfera\.js$#' => '/atmosfera.js', '#^/fuentes/([\w.-]+\.woff2)$#' => '/fuentes/$1'];
foreach ($compartidos as $patron => $destino) {
    if (preg_match($patron, $ruta)) {
        $archivo = $raiz . preg_replace($patron, $destino, $ruta);
        if (!is_file($archivo)) { http_response_code(404); return true; }
        $tipos = ['js' => 'text/javascript', 'woff2' => 'font/woff2'];
        header('Content-Type: ' . ($tipos[pathinfo($archivo, PATHINFO_EXTENSION)] ?? 'application/octet-stream'));
        readfile($archivo);
        return true;
    }
}
// misma política de contenido que en Apache, para ver los mismos errores que en el servidor
header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
if ($ruta !== '/' && is_file(__DIR__ . '/../public' . $ruta)) return false;   // archivos estáticos de app/public
require __DIR__ . '/../public/index.php';
