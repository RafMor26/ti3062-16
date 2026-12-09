#!/bin/bash
# Arcana Manager · reemplaza el certificado autofirmado por uno de Let's Encrypt (HZ-11, SC-8, SC-17).
# Let's Encrypt no emite certificados de 90 días para una IP sola, así que se usa el nombre gratuito
# <ip-con-guiones>.sslip.io, que resuelve a la IP elástica de web-16 (por ejemplo 54-83-128-99.sslip.io).
# Uso en web-16:  sudo bash app/deploy/certificado.sh
# Si algo falla, no se cambia nada: el sitio sigue con el certificado autofirmado.
set -euo pipefail
WEBROOT=/var/www/arcana/public
CRT=/etc/ssl/certs/arcana.crt
KEY=/etc/ssl/private/arcana.key

# IP pública de la instancia (metadatos de EC2 con token, IMDSv2)
T=$(curl -sf -X PUT http://169.254.169.254/latest/api/token -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
IP=$(curl -sf -H "X-aws-ec2-metadata-token: $T" http://169.254.169.254/latest/meta-data/public-ipv4)
NOMBRE="${IP//./-}.sslip.io"
echo "Nombre del sitio: https://$NOMBRE"
getent hosts "$NOMBRE" | grep -q "$IP" || { echo "El nombre $NOMBRE no resuelve a $IP: no se cambia nada."; exit 1; }

command -v certbot >/dev/null || apt-get install -y -q certbot >/dev/null
# Validación HTTP-01: Let's Encrypt pide un archivo por el puerto 80 (que redirige a HTTPS; eso está permitido)
certbot certonly --webroot -w "$WEBROOT" -d "$NOMBRE" --agree-tos --register-unsafely-without-email -n --keep-until-expiring

VIVO=/etc/letsencrypt/live/$NOMBRE
[ -s "$VIVO/fullchain.pem" ] || { echo "No se obtuvo el certificado: no se cambia nada."; exit 1; }
# Se guarda el autofirmado (para volver atrás) y arcana.conf queda igual: sus rutas apuntan al nuevo certificado
[ -L "$CRT" ] || cp -p "$CRT" "$CRT.autofirmado"
[ -L "$KEY" ] || cp -p "$KEY" "$KEY.autofirmado"
ln -sfn "$VIVO/fullchain.pem" "$CRT"
ln -sfn "$VIVO/privkey.pem" "$KEY"
# Renovación automática (cada 60 días aprox.): Apache recarga el certificado nuevo
install -d /etc/letsencrypt/renewal-hooks/deploy
printf '#!/bin/sh\nsystemctl reload apache2\n' > /etc/letsencrypt/renewal-hooks/deploy/recargar-apache.sh
chmod 755 /etc/letsencrypt/renewal-hooks/deploy/recargar-apache.sh
apache2ctl configtest && systemctl reload apache2
echo
echo "Listo: entra a https://$NOMBRE (sin advertencia del navegador)."
echo "Para volver al autofirmado: sudo ln -sfn $CRT.autofirmado $CRT && sudo ln -sfn $KEY.autofirmado $KEY && sudo systemctl reload apache2"
