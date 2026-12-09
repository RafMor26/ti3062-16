#!/bin/bash
# Arcana Manager · cifra con TLS las conexiones a MariaDB en bd-16 (HZ-12, SC-8).
# Uso en bd-16:  sudo bash bd-tls.sh            (se puede repetir: no regenera el certificado si ya existe)
# Después, en web-16:  sudo bash app/deploy/web-tls.sh   y comparar las huellas que muestran ambos.
set -euo pipefail
IP=${1:-10.16.2.10}                 # IP privada de bd-16: el certificado se emite a ese nombre
DIR=/etc/mysql/ssl
CNF=/etc/mysql/mariadb.conf.d/60-tls.cnf

install -d -m 750 -o root -g mysql "$DIR"
if [ ! -s "$DIR/bd.crt" ]; then
  # Certificado propio de bd-16 (la llave privada se crea aquí y nunca sale de esta máquina)
  openssl req -x509 -newkey rsa:3072 -sha256 -nodes -days 825 -subj "/CN=$IP" \
    -addext "subjectAltName=IP:$IP,DNS:$IP" -addext "basicConstraints=critical,CA:TRUE" \
    -addext "keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign" \
    -keyout "$DIR/bd.key" -out "$DIR/bd.crt" 2>/dev/null
fi
chown root:mysql "$DIR/bd.key" "$DIR/bd.crt"
chmod 640 "$DIR/bd.key"; chmod 644 "$DIR/bd.crt"

cat > "$CNF" <<EOF
# Arcana Manager · TLS obligatorio para conexiones por red (las locales por socket, como el respaldo, siguen igual)
[mariadbd]
ssl_cert = $DIR/bd.crt
ssl_key  = $DIR/bd.key
ssl_ca   = $DIR/bd.crt
tls_version = TLSv1.2,TLSv1.3
require_secure_transport = ON
EOF
chmod 644 "$CNF"
systemctl restart mariadb

# Además de la regla global, la cuenta de la app exige TLS por sí misma
mariadb -e "ALTER USER 'app_16'@'10.16.1.10' REQUIRE SSL;"
mariadb -e "SHOW GLOBAL VARIABLES WHERE Variable_name IN ('have_ssl', 'require_secure_transport', 'tls_version');"
echo
echo "Huella del certificado de bd-16 (compárala con la que muestra web-tls.sh en web-16):"
openssl x509 -in "$DIR/bd.crt" -noout -fingerprint -sha256
