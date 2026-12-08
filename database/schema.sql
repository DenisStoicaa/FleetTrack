-- Schema FleetTrack, Etapele 10–11
-- Rulează automat la prima pornire a containerului de MariaDB
-- (montat în /docker-entrypoint-initdb.d prin docker-compose.yml)
-- Tabela entității este "tiruri"; users și categorii sunt cele din ghid.

-- Fără această linie, diacriticele se pot salva greșit
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS fleettrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE fleettrack;

DROP TABLE IF EXISTS tiruri;
DROP TABLE IF EXISTS categorii;
DROP TABLE IF EXISTS users;

-- Dispecerii (conturile de utilizator); parola se păstrează doar ca hash bcrypt
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  parola_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tipul rutei: Domestic, EU, Non-EU
CREATE TABLE categorii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE tiruri (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  driver VARCHAR(50) NOT NULL,
  destination VARCHAR(50) NOT NULL,
  -- aceleași valori ca în backend/src/validation.js și frontend/src/constants.js
  trailerType ENUM('refrigerated', 'curtainsider', 'tanker') NOT NULL DEFAULT 'refrigerated',
  arrived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tiruri_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_tiruri_categorie
    FOREIGN KEY (categorie_id) REFERENCES categorii (id) ON DELETE SET NULL,
  INDEX idx_tiruri_user (user_id)
);

-- Date inițiale
INSERT INTO categorii (id, nume) VALUES (1, 'Domestic'), (2, 'EU'), (3, 'Non-EU');

-- Dispeceri demo, parola pentru amândoi: parola123 (hash bcrypt, cost 10)
INSERT INTO users (id, nume, email, parola_hash) VALUES
  (1, 'Ana Demo', 'ana@fleettrack.local',
   '$2b$10$OZqUofj/NKLt0v3IBRSEGedO7Kru6z3YXlCLl3MP37IgQ2oszmsAG'),
  (2, 'Bogdan Demo', 'bogdan@fleettrack.local',
   '$2b$10$OZqUofj/NKLt0v3IBRSEGedO7Kru6z3YXlCLl3MP37IgQ2oszmsAG');

-- Cele cinci tiruri din README, împărțite între cei doi dispeceri, ca separarea
-- datelor să se vadă (categorie: 1 Domestic, 2 EU, 3 Non-EU)
INSERT INTO tiruri (user_id, categorie_id, name, driver, destination, trailerType, arrived) VALUES
  (1, 2, 'B 101 FLT · Volvo FH16', 'Ion Popescu', 'Berlin', 'refrigerated', FALSE),
  (1, 1, 'B 202 FLT · Scania R450', 'Maria Ionescu', 'Cluj-Napoca', 'curtainsider', TRUE),
  (1, 3, 'CJ 303 FLT · DAF XF', 'Andrei Georgescu', 'Istanbul', 'tanker', FALSE),
  (2, 2, 'BV 404 FLT · Mercedes Actros', 'Elena Dumitrescu', 'Viena', 'curtainsider', FALSE),
  (2, 1, 'TM 505 FLT · MAN TGX', 'Mihai Stan', 'Constanța', 'refrigerated', TRUE);
