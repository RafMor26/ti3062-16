-- Arcana Manager · esquema de la base ti3062_16 (T38)
-- Se ejecuta en bd-16 como administrador:  sudo mariadb < 01-esquema.sql
-- Nombres, equipos y campeones son inventados.

SET NAMES utf8mb4;  -- los nombres llevan tildes: el cliente debe enviar UTF-8

CREATE DATABASE IF NOT EXISTS ti3062_16 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ti3062_16;

-- 1. Cuentas de la aplicación: organizador (dueño de la liga) o manager (solo su equipo)
CREATE TABLE usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(40) NOT NULL UNIQUE,
  nombre VARCHAR(80) NOT NULL,
  rol ENUM('organizador','manager') NOT NULL,
  hash_clave VARCHAR(255) NOT NULL,
  creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Temporadas de la liga
CREATE TABLE temporadas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE,
  inicio DATE NOT NULL,
  termino DATE NOT NULL,
  presupuesto_inicial INT UNSIGNED NOT NULL,
  activa BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (termino > inicio)
) ENGINE=InnoDB;

-- 3. Equipos: cada uno pertenece a una temporada y lo dirige un manager
CREATE TABLE equipos (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  temporada_id INT UNSIGNED NOT NULL,
  manager_id INT UNSIGNED NULL,
  nombre VARCHAR(60) NOT NULL,
  presupuesto INT UNSIGNED NOT NULL,
  puntos INT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE (temporada_id, nombre),
  UNIQUE (temporada_id, manager_id),
  FOREIGN KEY (temporada_id) REFERENCES temporadas(id),
  FOREIGN KEY (manager_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- 4. Jugadores profesionales (agentes libres cuando equipo_id es NULL)
CREATE TABLE jugadores (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  equipo_id INT UNSIGNED NULL,
  alias VARCHAR(30) NOT NULL UNIQUE,
  rol ENUM('superior','jungla','central','inferior','soporte') NOT NULL,
  habilidad TINYINT UNSIGNED NOT NULL,
  valor INT UNSIGNED NOT NULL,
  CHECK (habilidad BETWEEN 1 AND 100),
  FOREIGN KEY (equipo_id) REFERENCES equipos(id)
) ENGINE=InnoDB;

-- 5. Campeones del juego, con su clase y su afinidad elemental (dracos)
CREATE TABLE campeones (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE,
  clase ENUM('tanque','luchador','asesino','mago','tirador','soporte') NOT NULL,
  elemento ENUM('fuego','agua','tierra','aire') NOT NULL
) ENGINE=InnoDB;

-- 6. Partidas: las programa el organizador; el resultado lo calcula el servidor con la semilla.
--    La fila no se modifica después de creada (la app no tiene UPDATE ni DELETE aquí).
CREATE TABLE partidas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  temporada_id INT UNSIGNED NOT NULL,
  equipo_azul_id INT UNSIGNED NOT NULL,
  equipo_rojo_id INT UNSIGNED NOT NULL,
  programada DATETIME NOT NULL,
  semilla BIGINT UNSIGNED NOT NULL,
  creada_por INT UNSIGNED NOT NULL,
  creada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (equipo_azul_id <> equipo_rojo_id),
  FOREIGN KEY (temporada_id) REFERENCES temporadas(id),
  FOREIGN KEY (equipo_azul_id) REFERENCES equipos(id),
  FOREIGN KEY (equipo_rojo_id) REFERENCES equipos(id),
  FOREIGN KEY (creada_por) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- 7. Draft: qué campeón eligió cada jugador en una partida (un campeón no se repite en la misma partida)
CREATE TABLE draft (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  partida_id INT UNSIGNED NOT NULL,
  equipo_id INT UNSIGNED NOT NULL,
  jugador_id INT UNSIGNED NOT NULL,
  campeon_id INT UNSIGNED NOT NULL,
  orden TINYINT UNSIGNED NOT NULL,
  UNIQUE (partida_id, campeon_id),
  UNIQUE (partida_id, jugador_id),
  FOREIGN KEY (partida_id) REFERENCES partidas(id),
  FOREIGN KEY (equipo_id) REFERENCES equipos(id),
  FOREIGN KEY (jugador_id) REFERENCES jugadores(id),
  FOREIGN KEY (campeon_id) REFERENCES campeones(id)
) ENGINE=InnoDB;

-- 8. Estadísticas por jugador y partida (KDA, oro y si ganó). Una partida está jugada cuando tiene estadísticas.
CREATE TABLE estadisticas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  partida_id INT UNSIGNED NOT NULL,
  jugador_id INT UNSIGNED NOT NULL,
  equipo_id INT UNSIGNED NOT NULL,
  campeon_id INT UNSIGNED NOT NULL,
  asesinatos SMALLINT UNSIGNED NOT NULL,
  muertes SMALLINT UNSIGNED NOT NULL,
  asistencias SMALLINT UNSIGNED NOT NULL,
  oro INT UNSIGNED NOT NULL,
  gano BOOLEAN NOT NULL,
  UNIQUE (partida_id, jugador_id),
  FOREIGN KEY (partida_id) REFERENCES partidas(id),
  FOREIGN KEY (jugador_id) REFERENCES jugadores(id),
  FOREIGN KEY (equipo_id) REFERENCES equipos(id),
  FOREIGN KEY (campeon_id) REFERENCES campeones(id)
) ENGINE=InnoDB;

-- 9. Fichajes: traspaso de un jugador a un equipo con cargo a su presupuesto
CREATE TABLE fichajes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  temporada_id INT UNSIGNED NOT NULL,
  jugador_id INT UNSIGNED NOT NULL,
  equipo_origen_id INT UNSIGNED NULL,
  equipo_destino_id INT UNSIGNED NOT NULL,
  monto INT UNSIGNED NOT NULL,
  usuario_id INT UNSIGNED NOT NULL,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (temporada_id) REFERENCES temporadas(id),
  FOREIGN KEY (jugador_id) REFERENCES jugadores(id),
  FOREIGN KEY (equipo_origen_id) REFERENCES equipos(id),
  FOREIGN KEY (equipo_destino_id) REFERENCES equipos(id),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- 10. Registro de cambios: cada acción de la app, permitida o denegada (solo se agregan filas)
CREATE TABLE registro_cambios (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario_id INT UNSIGNED NULL,
  accion VARCHAR(60) NOT NULL,
  detalle VARCHAR(255) NOT NULL DEFAULT '',
  resultado ENUM('permitido','denegado') NOT NULL,
  ip VARCHAR(45) NOT NULL DEFAULT '',
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
) ENGINE=InnoDB;

-- Datos iniciales (las cuentas de usuarios se crean aparte, con sus claves cifradas)
INSERT INTO temporadas (nombre, inicio, termino, presupuesto_inicial, activa)
VALUES ('Temporada 1: Despertar de los Dracos', '2026-12-01', '2027-02-28', 1000, TRUE);

INSERT INTO equipos (temporada_id, nombre, presupuesto) VALUES
  (1, 'Lobos de Ceniza', 1000),
  (1, 'Cuervos del Ocaso', 1000),
  (1, 'Titanes de Basalto', 1000),
  (1, 'Serpientes de Jade', 1000),
  (1, 'Halcones Boreales', 1000),
  (1, 'Mareas Sombrías', 1000),
  (1, 'Forja Carmesí', 1000),
  (1, 'Vigías del Alba', 1000);

INSERT INTO campeones (nombre, clase, elemento) VALUES
  ('Ashka', 'mago', 'fuego'),
  ('Brontar', 'tanque', 'tierra'),
  ('Cyrel', 'tirador', 'aire'),
  ('Dravia', 'asesino', 'fuego'),
  ('Eldrin', 'soporte', 'agua'),
  ('Fenrok', 'luchador', 'tierra'),
  ('Galea', 'soporte', 'aire'),
  ('Hexira', 'mago', 'agua'),
  ('Ivarra', 'tirador', 'fuego'),
  ('Jorvik', 'tanque', 'agua'),
  ('Keshra', 'asesino', 'aire'),
  ('Lumen', 'soporte', 'fuego'),
  ('Mordak', 'luchador', 'fuego'),
  ('Nyssa', 'asesino', 'agua'),
  ('Orsk', 'tanque', 'aire'),
  ('Pyrel', 'mago', 'tierra'),
  ('Quillon', 'tirador', 'tierra'),
  ('Rhuna', 'luchador', 'agua'),
  ('Sabeth', 'mago', 'aire'),
  ('Tamsor', 'soporte', 'tierra');

INSERT INTO jugadores (equipo_id, alias, rol, habilidad, valor) VALUES
  (1, 'Wenix', 'superior', 92, 181),
  (1, 'Zendo', 'jungla', 66, 142),
  (1, 'Kaiel', 'central', 73, 134),
  (1, 'Bryum', 'inferior', 86, 177),
  (1, 'Orien', 'soporte', 66, 126),
  (2, 'Fenra', 'superior', 67, 133),
  (2, 'Jukdo', 'jungla', 87, 163),
  (2, 'Quoar', 'central', 85, 162),
  (2, 'Daxum', 'inferior', 68, 149),
  (2, 'Fenis', 'soporte', 68, 149),
  (3, 'Kaiok', 'superior', 85, 168),
  (3, 'Jukis', 'jungla', 92, 176),
  (3, 'Pimra', 'central', 85, 160),
  (3, 'Jukix', 'inferior', 83, 172),
  (3, 'Daxdo', 'soporte', 91, 193),
  (4, 'Orira', 'superior', 71, 154),
  (4, 'Quoen', 'jungla', 86, 163),
  (4, 'Nimok', 'central', 87, 186),
  (4, 'Quoyn', 'inferior', 61, 122),
  (4, 'Lyryn', 'soporte', 79, 161),
  (5, 'Jukum', 'superior', 78, 144),
  (5, 'Quois', 'jungla', 64, 137),
  (5, 'Wendo', 'central', 79, 166),
  (5, 'Kaiix', 'inferior', 91, 174),
  (5, 'Daxar', 'soporte', 90, 171),
  (6, 'Rhoar', 'superior', 88, 177),
  (6, 'Daxra', 'jungla', 68, 136),
  (6, 'Moxok', 'central', 65, 139),
  (6, 'Kaium', 'inferior', 66, 140),
  (6, 'Pimum', 'soporte', 80, 146),
  (7, 'Celyn', 'superior', 89, 165),
  (7, 'Solyn', 'jungla', 91, 190),
  (7, 'Celra', 'central', 63, 127),
  (7, 'Yarra', 'inferior', 81, 164),
  (7, 'Celdo', 'soporte', 70, 128),
  (8, 'Oriok', 'superior', 83, 163),
  (8, 'Bryen', 'jungla', 78, 153),
  (8, 'Jukra', 'central', 64, 120),
  (8, 'Daxen', 'inferior', 72, 143),
  (8, 'Rhook', 'soporte', 73, 153);

-- Agentes libres para probar los fichajes
INSERT INTO jugadores (equipo_id, alias, rol, habilidad, valor) VALUES
  (NULL, 'Varkos', 'superior', 70, 220),
  (NULL, 'Ilune', 'jungla', 70, 194),
  (NULL, 'Torrin', 'central', 80, 205),
  (NULL, 'Maeve', 'inferior', 89, 219),
  (NULL, 'Skarn', 'soporte', 76, 183);


SELECT 'tablas' AS que, COUNT(*) AS cantidad FROM information_schema.tables WHERE table_schema='ti3062_16'
UNION ALL SELECT 'equipos', COUNT(*) FROM equipos
UNION ALL SELECT 'jugadores', COUNT(*) FROM jugadores
UNION ALL SELECT 'campeones', COUNT(*) FROM campeones;
