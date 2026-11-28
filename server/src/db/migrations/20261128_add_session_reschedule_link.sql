ALTER TABLE study_sessions
  ADD COLUMN rescheduled_from_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER actual_minutes,
  ADD KEY ix_sessions_rescheduled_from (user_id, rescheduled_from_id);
