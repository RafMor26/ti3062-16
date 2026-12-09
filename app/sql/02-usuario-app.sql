-- Arcana Manager · usuario de la aplicación con privilegios mínimos (T39)
-- Solo puede conectarse desde web-16 (10.16.1.10). Nunca ALL, nunca DELETE, nunca '%'.
-- CAMBIAR_CLAVE se reemplaza al ejecutar (ver la bitácora); la clave no queda en el repositorio.
USE ti3062_16;

CREATE USER 'app_16'@'10.16.1.10' IDENTIFIED BY 'CAMBIAR_CLAVE' WITH MAX_USER_CONNECTIONS 20;

-- Catálogos: solo lectura
GRANT SELECT ON ti3062_16.usuarios   TO 'app_16'@'10.16.1.10';
GRANT SELECT ON ti3062_16.temporadas TO 'app_16'@'10.16.1.10';
GRANT SELECT ON ti3062_16.campeones  TO 'app_16'@'10.16.1.10';

-- Lo único que la app puede modificar, y solo en las columnas necesarias
GRANT SELECT, UPDATE (presupuesto, puntos) ON ti3062_16.equipos   TO 'app_16'@'10.16.1.10';
GRANT SELECT, UPDATE (equipo_id)           ON ti3062_16.jugadores TO 'app_16'@'10.16.1.10';

-- Historial: se agregan filas, pero no se pueden cambiar ni borrar (integridad de resultados)
GRANT SELECT, INSERT ON ti3062_16.partidas         TO 'app_16'@'10.16.1.10';
GRANT SELECT, INSERT ON ti3062_16.draft            TO 'app_16'@'10.16.1.10';
GRANT SELECT, INSERT ON ti3062_16.estadisticas     TO 'app_16'@'10.16.1.10';
GRANT SELECT, INSERT ON ti3062_16.fichajes         TO 'app_16'@'10.16.1.10';
GRANT SELECT, INSERT ON ti3062_16.registro_cambios TO 'app_16'@'10.16.1.10';

-- Evidencia sin mostrar el hash de la clave (SHOW GRANTS lo incluye)
SELECT table_name AS objeto, GROUP_CONCAT(privilege_type ORDER BY privilege_type) AS privilegios
  FROM information_schema.table_privileges WHERE grantee = "'app_16'@'10.16.1.10'" GROUP BY table_name
UNION ALL
SELECT CONCAT(table_name, '.', column_name), GROUP_CONCAT(privilege_type ORDER BY privilege_type)
  FROM information_schema.column_privileges WHERE grantee = "'app_16'@'10.16.1.10'" GROUP BY table_name, column_name;
