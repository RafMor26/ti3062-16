#!/bin/bash
# Arcana Manager · deja la base LOCAL de pruebas igual que recién instalada (mismo usuario app_16 y clave)
set -e
cd "$(dirname "$0")/../.."
mariadb -e "DROP DATABASE IF EXISTS ti3062_16"
mariadb < app/sql/01-esquema.sql > /dev/null
sed -e "/CREATE USER/d" -e "s/10\.16\.1\.10/localhost/g" app/sql/02-usuario-app.sql | mariadb > /dev/null
sed -e "s/10\.16\.1\.10/localhost/g" app/sql/03-administracion.sql | mariadb > /dev/null
H1=$(php -r 'echo password_hash("organizador-local", PASSWORD_DEFAULT);'); H2=$(php -r 'echo password_hash("lobos-local", PASSWORD_DEFAULT);'); H3=$(php -r 'echo password_hash("cuervos-local", PASSWORD_DEFAULT);')
mariadb ti3062_16 <<SQL
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('organizador','Organizador (local)','organizador','$H1');
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('lobos','Manager de Lobos','manager','$H2');
UPDATE equipos SET manager_id = LAST_INSERT_ID() WHERE nombre = 'Lobos de Ceniza';
INSERT INTO usuarios (usuario, nombre, rol, hash_clave) VALUES ('cuervos','Manager de Cuervos','manager','$H3');
UPDATE equipos SET manager_id = LAST_INSERT_ID() WHERE nombre = 'Cuervos del Ocaso';
SQL
