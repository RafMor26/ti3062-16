-- Arcana Manager · ampliación para RF-06 (temporadas), RF-09 (MVP) y RF-10 (administración del organizador)
-- Se ejecuta en bd-16 como administrador después de 01 y 02:  sudo mariadb < 03-administracion.sql
-- Se puede ejecutar más de una vez sin efectos extra. Sigue sin haber ALL ni '%', y ningún DELETE sobre resultados.
USE ti3062_16;

-- Cada campeón guarda cuándo se agregó: una partida usa solo los campeones que existían al programarla,
-- así agregar campeones nuevos no cambia el draft de partidas antiguas ni rompe su verificación por semilla.
-- Los campeones que ya existían quedan con una fecha anterior a cualquier partida.
ALTER TABLE campeones ADD COLUMN IF NOT EXISTS creado DATETIME NOT NULL DEFAULT '2026-01-01 00:00:00';
ALTER TABLE campeones ALTER COLUMN creado SET DEFAULT CURRENT_TIMESTAMP;

-- Las cuentas que crea la app son siempre de manager: la app no recibe permiso sobre la columna rol,
-- así que ni con la app comprometida se podría crear otra cuenta de organizador.
ALTER TABLE usuarios ALTER COLUMN rol SET DEFAULT 'manager';

-- RF-06: el organizador crea temporadas; la nueva queda activa y los equipos pasan a ella con su plantel
GRANT INSERT, UPDATE (activa)   ON ti3062_16.temporadas TO 'app_16'@'10.16.1.10';
GRANT INSERT, UPDATE (manager_id) ON ti3062_16.equipos  TO 'app_16'@'10.16.1.10';

-- Eliminar una temporada creada por error: DELETE solo en temporadas y equipos. Las claves foráneas de
-- partidas, estadísticas, draft y fichajes impiden borrar una temporada o un equipo que tenga historial,
-- y partidas, estadísticas, draft, fichajes y registro_cambios siguen sin DELETE (P10).
GRANT DELETE ON ti3062_16.temporadas TO 'app_16'@'10.16.1.10';
GRANT DELETE ON ti3062_16.equipos    TO 'app_16'@'10.16.1.10';

-- RF-10: agentes libres, campeones y cuentas de manager (sin la columna rol)
GRANT INSERT ON ti3062_16.jugadores TO 'app_16'@'10.16.1.10';
GRANT INSERT ON ti3062_16.campeones TO 'app_16'@'10.16.1.10';
GRANT INSERT (usuario, nombre, hash_clave) ON ti3062_16.usuarios TO 'app_16'@'10.16.1.10';

-- Índice para los límites por IP (intentos de inicio de sesión y acciones por minuto)
CREATE INDEX IF NOT EXISTS ix_registro_ip_fecha ON ti3062_16.registro_cambios (ip, fecha);
