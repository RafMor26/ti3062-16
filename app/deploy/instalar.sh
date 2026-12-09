#!/bin/bash
# Arcana Manager · instala o actualiza la app en web-16 desde el repositorio.
# Uso:  sudo bash app/deploy/instalar.sh   (desde la carpeta del repositorio clonado)
set -euo pipefail
ORIGEN=$(cd "$(dirname "$0")/.." && pwd)
DESTINO=/var/www/arcana

# Extensiones de PHP que necesita la app
for m in pdo_mysql mbstring; do
  php -m | grep -qi "^$m$" || { echo "Falta la extensión PHP $m: sudo apt install -y php-mysql php-mbstring"; exit 1; }
done

install -d -m 750 -o root -g www-data "$DESTINO"
rm -rf "$DESTINO/public" "$DESTINO/src"
cp -r "$ORIGEN/public" "$ORIGEN/src" "$DESTINO/"
# piezas compartidas con el sistema de gestión: motor 3D, atmósfera nocturna y fuentes pixel
install -d "$DESTINO/public/vendor" "$DESTINO/public/fuentes"
cp "$ORIGEN/../vendor/three.min.js" "$ORIGEN/../vendor/LICENSE-three.txt" "$DESTINO/public/vendor/"
cp "$ORIGEN/../atmosfera.js" "$DESTINO/public/"
cp "$ORIGEN"/../fuentes/*.woff2 "$ORIGEN"/../fuentes/OFL-*.txt "$DESTINO/public/fuentes/"
# Apache (www-data) solo puede leer: no puede modificar el código
chown -R root:www-data "$DESTINO"
find "$DESTINO" -type d -exec chmod 750 {} +
find "$DESTINO" -type f -exec chmod 640 {} +

install -m 644 "$ORIGEN/deploy/arcana.conf" /etc/apache2/sites-available/arcana.conf
a2enmod -q ssl headers rewrite >/dev/null
a2dissite -q 000-default >/dev/null 2>&1 || true
# Sin /server-status ni listados automáticos: no se usan y revelan versión y tráfico del servidor a usuarios locales
a2dismod -q -f status autoindex >/dev/null 2>&1 || true
a2ensite -q arcana >/dev/null
apache2ctl configtest
systemctl reload apache2
echo "Arcana Manager instalada en $DESTINO"
