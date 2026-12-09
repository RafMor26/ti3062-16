<?php
// Arcana Manager · genera el SQL para crear una cuenta con la clave cifrada (bcrypt).
// Uso en web-16:  php cuenta.php <usuario> <organizador|manager> "<Nombre>" ["<Equipo que dirige>"]
// El SQL resultante se ejecuta en bd-16 como administrador. Es la única forma de crear un organizador:
// la app solo puede crear managers (no tiene permiso sobre la columna rol).
declare(strict_types=1);
if ($argc < 4 || !in_array($argv[2], ['organizador', 'manager'], true)) {
    fwrite(STDERR, "Uso: php cuenta.php <usuario> <organizador|manager> \"<Nombre>\" [\"<Equipo>\"]\n");
    exit(1);
}
function pedir(string $texto): string
{
    fwrite(STDERR, $texto);
    system('stty -echo');
    $v = rtrim((string)fgets(STDIN), "\r\n");
    system('stty echo');
    fwrite(STDERR, "\n");
    return $v;
}
$c1 = pedir("Clave para {$argv[1]} (mínimo 12 caracteres): ");
$c2 = pedir('Repite la clave: ');
if ($c1 !== $c2 || strlen($c1) < 12) {
    fwrite(STDERR, "Las claves no coinciden o son muy cortas.\n");
    exit(1);
}
$q = fn(string $s) => "'" . str_replace(["\\", "'"], ["\\\\", "\\'"], $s) . "'";
echo 'INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('
    . $q($argv[1]) . ', ' . $q($argv[3]) . ', ' . $q($argv[2]) . ', ' . $q(password_hash($c1, PASSWORD_DEFAULT)) . ");\n";
if (!empty($argv[4])) {
    echo 'UPDATE equipos SET manager_id = LAST_INSERT_ID() WHERE nombre = ' . $q($argv[4]) . " AND temporada_id = (SELECT id FROM temporadas WHERE activa = 1);\n";
}
