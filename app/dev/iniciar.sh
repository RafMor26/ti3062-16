#!/bin/bash
# Arcana Manager · vista previa local en WSL (Ubuntu). En Windows es más simple: doble clic en app\dev\windows\vista-previa.bat
# Uso, desde la carpeta del repositorio dentro de WSL:   bash app/dev/iniciar.sh
# Después abre en Windows:  http://localhost:8080   (los cambios en los archivos se ven al recargar)
set -euo pipefail
cd "$(dirname "$0")/../.."
DEV=app/dev

if ! command -v php >/dev/null || ! command -v mariadb >/dev/null || ! php -m | grep -qi '^mbstring$'; then
  echo "Falta instalar PHP o MariaDB. Ejecuta una vez:"
  echo "  sudo apt update && sudo apt install -y php-cli php-mysql php-mbstring mariadb-server"
  exit 1
fi
sudo service mariadb start >/dev/null 2>&1 || sudo service mysql start >/dev/null 2>&1 || true

# Primera vez: base local con los mismos datos iniciales y cuentas de prueba (claves solo locales)
if ! sudo mariadb -e "USE ti3062_16" 2>/dev/null; then
  echo "Creando la base local ti3062_16..."
  sudo mariadb < app/sql/01-esquema.sql >/dev/null
  CLAVE=$(head -c 18 /dev/urandom | base64 | tr -d '/+=')
  sed -e "s/CAMBIAR_CLAVE/$CLAVE/" -e "s/10\.16\.1\.10/localhost/g" app/sql/02-usuario-app.sql | sudo mariadb >/dev/null
  printf '[bd]\nhost = localhost\nnombre = ti3062_16\nusuario = app_16\nclave = "%s"\n' "$CLAVE" > "$DEV/db.local.ini"
  chmod 600 "$DEV/db.local.ini"
  H1=$(php -r 'echo password_hash("organizador-local", PASSWORD_DEFAULT);')
  H2=$(php -r 'echo password_hash("lobos-local", PASSWORD_DEFAULT);')
  sudo mariadb ti3062_16 <<SQL
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('organizador', 'Organizador (local)', 'organizador', '$H1');
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('lobos', 'Manager de Lobos (local)', 'manager', '$H2');
UPDATE equipos SET manager_id = LAST_INSERT_ID() WHERE nombre = 'Lobos de Ceniza';
SQL
  echo "Cuentas de la vista previa: organizador / organizador-local · lobos / lobos-local"
fi

# Ampliaciones de la base (03-*.sql en adelante): se pueden repetir sin problema
for f in app/sql/0[3-9]*.sql; do
  [ -e "$f" ] && sed -e "s/10\.16\.1\.10/localhost/g" "$f" | sudo mariadb >/dev/null
done

echo "Vista previa en http://localhost:8080  (Ctrl+C para detener)"
ARCANA_INI="$PWD/$DEV/db.local.ini" php -S 0.0.0.0:8080 -t app/public "$DEV/router.php"
