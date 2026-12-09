#!/bin/bash
# Arcana Manager · hace que la app en web-16 se conecte a bd-16 solo por TLS y verificando su certificado (HZ-12).
# Uso en web-16, después de bd-tls.sh en bd-16:  sudo bash app/deploy/web-tls.sh
set -euo pipefail
IP=${1:-10.16.2.10}
INI=/etc/ti3062/db.ini
CA=/etc/ti3062/ca-bd.pem
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

# Se pide el certificado a bd-16 por el propio protocolo de MariaDB (no hay que copiar archivos entre máquinas)
openssl s_client -starttls mysql -connect "$IP:3306" -showcerts </dev/null 2>/dev/null | openssl x509 > "$TMP" \
  || { echo "bd-16 no presentó un certificado TLS: ¿se ejecutó bd-tls.sh?"; exit 1; }
echo "Huella del certificado que presenta bd-16:"
openssl x509 -in "$TMP" -noout -fingerprint -sha256
read -rp "¿Es la misma huella que mostró bd-tls.sh en bd-16? (si/no) " r
[ "$r" = "si" ] || { echo "Cancelado: sin coincidencia no se confía en el certificado."; exit 1; }

install -m 644 -o root -g www-data "$TMP" "$CA"
grep -q '^ca *=' "$INI" || printf 'ca = %s\n' "$CA" >> "$INI"

# Prueba con la misma configuración que usa la app (como www-data)
sudo -u www-data php -r '
  require "/var/www/arcana/src/nucleo.php";
  $c = fila("SHOW SESSION STATUS LIKE \"Ssl_cipher\"")["Value"] ?? "";
  $v = fila("SHOW SESSION STATUS LIKE \"Ssl_version\"")["Value"] ?? "";
  echo $c !== "" ? "OK: la app se conecta a bd-16 cifrado ($v, $c)\n" : "ERROR: la conexión no está cifrada\n";
  exit($c !== "" ? 0 : 1);'
