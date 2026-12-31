-- Optional student photos. Run ONCE on the database before deploying the new backend.
CREATE TABLE IF NOT EXISTS student_photos (
  student_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  photo MEDIUMTEXT NOT NULL,
  thumb TEXT NOT NULL,
  CONSTRAINT fk_photo_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
