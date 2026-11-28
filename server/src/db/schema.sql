CREATE DATABASE IF NOT EXISTS smart_study_planner
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE smart_study_planner;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  email_normalized VARCHAR(254) NULL,
  password_hash VARCHAR(255) NULL,
  auth_mode ENUM('demo', 'password') NOT NULL DEFAULT 'demo',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email_normalized)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS subjects (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  name VARCHAR(100) NOT NULL,
  difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL DEFAULT 'Medium',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_subjects_user_name (user_id, name),
  UNIQUE KEY uq_subjects_user_id (user_id, id),
  CONSTRAINT fk_subjects_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS topics (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  subject_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title VARCHAR(120) NOT NULL,
  status ENUM('pending', 'in-progress', 'done') NOT NULL DEFAULT 'pending',
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_topics_user_subject_title (user_id, subject_id, title),
  UNIQUE KEY uq_topics_user_subject_id (user_id, subject_id, id),
  KEY ix_topics_user_subject_position (user_id, subject_id, sort_order),
  CONSTRAINT fk_topics_user_subject FOREIGN KEY (user_id, subject_id)
    REFERENCES subjects (user_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS tasks (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  subject_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  topic_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  title VARCHAR(160) NOT NULL,
  due_date DATE NOT NULL,
  priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
  estimated_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  status ENUM('Pending', 'In progress', 'Completed') NOT NULL DEFAULT 'Pending',
  completed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_tasks_user_id (user_id, id),
  KEY ix_tasks_user_status_due (user_id, status, due_date),
  KEY ix_tasks_user_subject_status (user_id, subject_id, status),
  CONSTRAINT chk_tasks_estimated_minutes CHECK (estimated_minutes BETWEEN 15 AND 480),
  CONSTRAINT chk_tasks_topic_needs_subject CHECK (topic_id IS NULL OR subject_id IS NOT NULL),
  CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_tasks_user_subject FOREIGN KEY (user_id, subject_id)
    REFERENCES subjects (user_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_tasks_user_subject_topic FOREIGN KEY (user_id, subject_id, topic_id)
    REFERENCES topics (user_id, subject_id, id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS exams (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  subject_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title VARCHAR(120) NOT NULL,
  exam_date DATE NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_exams_user_date (user_id, exam_date),
  KEY ix_exams_user_subject (user_id, subject_id),
  CONSTRAINT fk_exams_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_exams_user_subject FOREIGN KEY (user_id, subject_id)
    REFERENCES subjects (user_id, id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS availability (
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  weekday TINYINT UNSIGNED NOT NULL,
  available_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, weekday),
  CONSTRAINT chk_availability_weekday CHECK (weekday BETWEEN 0 AND 6),
  CONSTRAINT chk_availability_minutes CHECK (available_minutes <= 1440),
  CONSTRAINT fk_availability_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS study_sessions (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  task_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  subject_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  title VARCHAR(160) NOT NULL,
  scheduled_start DATETIME(3) NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL,
  actual_minutes SMALLINT UNSIGNED NULL,
  rescheduled_from_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  status ENUM('planned', 'completed', 'cancelled') NOT NULL DEFAULT 'planned',
  source ENUM('generated', 'manual') NOT NULL DEFAULT 'generated',
  completed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY ix_sessions_user_start (user_id, scheduled_start),
  KEY ix_sessions_user_status_start (user_id, status, scheduled_start),
  KEY ix_sessions_user_subject_start (user_id, subject_id, scheduled_start),
  KEY ix_sessions_rescheduled_from (user_id, rescheduled_from_id),
  CONSTRAINT chk_sessions_duration CHECK (duration_minutes BETWEEN 1 AND 1440),
  CONSTRAINT chk_sessions_actual_duration CHECK (actual_minutes IS NULL OR actual_minutes <= 1440),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_user_task FOREIGN KEY (user_id, task_id)
    REFERENCES tasks (user_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_sessions_user_subject FOREIGN KEY (user_id, subject_id)
    REFERENCES subjects (user_id, id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO users (id, display_name, email_normalized, auth_mode)
VALUES ('11111111-1111-4111-8111-111111111111', 'Local demo student', 'demo@local.invalid', 'demo')
ON DUPLICATE KEY UPDATE id = id;
