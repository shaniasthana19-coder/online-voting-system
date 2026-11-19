-- Online Voting System – Class Representative Election
-- MySQL 8.0+ schema. Run: mysql -u root -p < schema.sql
CREATE DATABASE IF NOT EXISTS voting_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE voting_system;

CREATE TABLE roles (
  id   TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(20) NOT NULL UNIQUE
);
INSERT INTO roles (id, name) VALUES (1, 'admin'), (2, 'voter');

CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id       TINYINT UNSIGNED NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
  INDEX idx_users_name (full_name)
);

CREATE TABLE voter_profiles (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         INT UNSIGNED NOT NULL UNIQUE,
  student_id      VARCHAR(20) NOT NULL UNIQUE,
  approval_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by     INT UNSIGNED NULL,
  reviewed_at     DATETIME NULL,
  -- Deleting a user removes the profile; the votes FK below (RESTRICT) blocks that if they voted.
  CONSTRAINT fk_vp_user     FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_vp_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_vp_status (approval_status)
);

CREATE TABLE elections (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  description TEXT NULL,
  start_date  DATETIME NULL,
  end_date    DATETIME NULL,
  status      ENUM('draft','active','closed','declared') NOT NULL DEFAULT 'draft',
  created_by  INT UNSIGNED NOT NULL,
  started_at  DATETIME NULL,
  closed_at   DATETIME NULL,
  declared_at DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_el_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_el_status (status)
);

CREATE TABLE candidates (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  election_id INT UNSIGNED NOT NULL,
  name        VARCHAR(100) NOT NULL,
  student_id  VARCHAR(20) NOT NULL,
  manifesto   VARCHAR(500) NULL,
  photo_path  VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cand_election FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE RESTRICT,
  UNIQUE KEY uq_cand_student_per_election (election_id, student_id),
  -- Lets votes reference (candidate, election) together.
  UNIQUE KEY uq_cand_id_election (id, election_id)
);

CREATE TABLE votes (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  election_id  INT UNSIGNED NOT NULL,
  voter_id     INT UNSIGNED NOT NULL,
  candidate_id INT UNSIGNED NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_one_vote (election_id, voter_id),
  INDEX idx_votes_candidate (candidate_id),
  CONSTRAINT fk_vote_election  FOREIGN KEY (election_id) REFERENCES elections(id) ON DELETE RESTRICT,
  CONSTRAINT fk_vote_voter     FOREIGN KEY (voter_id)    REFERENCES voter_profiles(id) ON DELETE RESTRICT,
  -- The candidate must belong to the same election as the vote.
  CONSTRAINT fk_vote_candidate FOREIGN KEY (candidate_id, election_id)
    REFERENCES candidates(id, election_id) ON DELETE RESTRICT
);
