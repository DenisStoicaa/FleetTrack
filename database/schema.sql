-- Schema FleetTrack (Etapele 10–11, plus șoferi, curse, mentenanță și 2FA)
-- Rulează automat la prima pornire a containerului de MariaDB
-- (montat în /docker-entrypoint-initdb.d prin docker-compose.yml).
-- După orice modificare: docker compose down -v, apoi docker compose up -d.

-- Fără această linie, diacriticele se pot salva greșit
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS fleettrack
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE fleettrack;

-- ordinea inversă creării: întâi tabelele care depind de altele
DROP TABLE IF EXISTS mentenanta;
DROP TABLE IF EXISTS curse;
DROP TABLE IF EXISTS tiruri;
DROP TABLE IF EXISTS soferi;
DROP TABLE IF EXISTS categorii;
DROP TABLE IF EXISTS users;

-- Dispecerii (conturile de utilizator); parola se păstrează doar ca hash bcrypt.
-- 2FA (Google Authenticator): secretul TOTP, dacă e activ și ultimul pas de timp
-- folosit (un cod nu poate fi folosit de două ori).
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  parola_hash VARCHAR(255) NOT NULL,
  totp_secret VARCHAR(64) NULL,
  totp_activ BOOLEAN NOT NULL DEFAULT FALSE,
  totp_ultimul_pas BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Tipul rutei: Domestic, EU, Non-EU (comun tuturor dispecerilor)
CREATE TABLE categorii (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nume VARCHAR(50) NOT NULL UNIQUE
);

-- Șoferii fiecărui dispecer; un nume apare o singură dată la același dispecer
CREATE TABLE soferi (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  nume VARCHAR(50) NOT NULL,
  telefon VARCHAR(20) NULL,
  permis ENUM('C', 'CE', 'C1E') NOT NULL DEFAULT 'CE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_soferi_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT uq_soferi_user_nume UNIQUE (user_id, nume)
);

CREATE TABLE tiruri (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED NULL,
  -- șoferul tirului; un șofer cu tiruri alocate nu poate fi șters (RESTRICT)
  sofer_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  destination VARCHAR(50) NOT NULL,
  -- aceleași valori ca în backend/src/validation.js și frontend/src/constants.js
  trailerType ENUM('refrigerated', 'curtainsider', 'tanker') NOT NULL DEFAULT 'refrigerated',
  arrived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tiruri_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_tiruri_categorie
    FOREIGN KEY (categorie_id) REFERENCES categorii (id) ON DELETE SET NULL,
  CONSTRAINT fk_tiruri_sofer
    FOREIGN KEY (sofer_id) REFERENCES soferi (id) ON DELETE RESTRICT,
  INDEX idx_tiruri_user (user_id)
);

-- Istoricul curselor unui tir; dispar odată cu tirul
CREATE TABLE curse (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tir_id INT UNSIGNED NOT NULL,
  plecare VARCHAR(50) NOT NULL,
  destinatie VARCHAR(50) NOT NULL,
  data_plecare DATE NOT NULL,
  data_sosire DATE NULL,
  km INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_curse_tir
    FOREIGN KEY (tir_id) REFERENCES tiruri (id) ON DELETE CASCADE,
  CONSTRAINT chk_curse_date CHECK (data_sosire IS NULL OR data_sosire >= data_plecare),
  INDEX idx_curse_tir (tir_id)
);

-- Reviziile și reparațiile unui tir; dispar odată cu tirul
CREATE TABLE mentenanta (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tir_id INT UNSIGNED NOT NULL,
  data DATE NOT NULL,
  tip ENUM('revizie', 'reparatie', 'anvelope', 'itp') NOT NULL,
  cost DECIMAL(10, 2) NOT NULL DEFAULT 0,
  observatii VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mentenanta_tir
    FOREIGN KEY (tir_id) REFERENCES tiruri (id) ON DELETE CASCADE,
  CONSTRAINT chk_mentenanta_cost CHECK (cost >= 0),
  INDEX idx_mentenanta_tir (tir_id)
);

-- Date inițiale
INSERT INTO categorii (id, nume) VALUES (1, 'Domestic'), (2, 'EU'), (3, 'Non-EU');

-- Dispeceri demo, parola pentru amândoi: parola123 (hash bcrypt, cost 10); 2FA dezactivat
INSERT INTO users (id, nume, email, parola_hash) VALUES
  (1, 'Ana Demo', 'ana@fleettrack.local',
   '$2b$10$OZqUofj/NKLt0v3IBRSEGedO7Kru6z3YXlCLl3MP37IgQ2oszmsAG'),
  (2, 'Bogdan Demo', 'bogdan@fleettrack.local',
   '$2b$10$OZqUofj/NKLt0v3IBRSEGedO7Kru6z3YXlCLl3MP37IgQ2oszmsAG');

INSERT INTO soferi (id, user_id, nume, telefon, permis) VALUES
  (1, 1, 'Ion Popescu', '0722 111 222', 'CE'),
  (2, 1, 'Maria Ionescu', '0733 222 333', 'CE'),
  (3, 1, 'Andrei Georgescu', '0744 333 444', 'C1E'),
  (4, 2, 'Elena Dumitrescu', '0755 444 555', 'CE'),
  (5, 2, 'Mihai Stan', NULL, 'C');

-- Cele cinci tiruri din README, împărțite între cei doi dispeceri, ca separarea
-- datelor să se vadă (categorie: 1 Domestic, 2 EU, 3 Non-EU)
INSERT INTO tiruri (id, user_id, categorie_id, sofer_id, name, destination, trailerType, arrived) VALUES
  (1, 1, 2, 1, 'B 101 FLT · Volvo FH16', 'Berlin', 'refrigerated', FALSE),
  (2, 1, 1, 2, 'B 202 FLT · Scania R450', 'Cluj-Napoca', 'curtainsider', TRUE),
  (3, 1, 3, 3, 'CJ 303 FLT · DAF XF', 'Istanbul', 'tanker', FALSE),
  (4, 2, 2, 4, 'BV 404 FLT · Mercedes Actros', 'Viena', 'curtainsider', FALSE),
  (5, 2, 1, 5, 'TM 505 FLT · MAN TGX', 'Constanța', 'refrigerated', TRUE);

INSERT INTO curse (tir_id, plecare, destinatie, data_plecare, data_sosire, km) VALUES
  (1, 'București', 'Budapesta', '2026-11-02', '2026-11-03', 830),
  (1, 'Budapesta', 'București', '2026-11-05', '2026-11-06', 830),
  (2, 'București', 'Cluj-Napoca', '2026-11-20', '2026-11-20', 450),
  (3, 'Constanța', 'Sofia', '2026-11-10', '2026-11-11', 420),
  (4, 'Brașov', 'Viena', '2026-11-12', '2026-11-13', 1050);

INSERT INTO mentenanta (tir_id, data, tip, cost, observatii) VALUES
  (1, '2026-10-15', 'revizie', 2450.00, 'Schimb ulei și filtre'),
  (1, '2026-11-18', 'anvelope', 5600.00, 'Anvelope de iarnă, axa motoare'),
  (3, '2026-09-30', 'itp', 380.00, NULL),
  (4, '2026-11-01', 'reparatie', 1200.00, 'Senzor ABS');
