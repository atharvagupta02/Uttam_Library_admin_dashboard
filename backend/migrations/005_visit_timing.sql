-- Adds the student's actual coming/leaving time (e.g. 08:00 to 11:00), entered by staff at admission.
-- Run ONCE. Existing students and memberships are untouched; the new columns start empty.
ALTER TABLE memberships
  ADD COLUMN visit_from TIME NULL AFTER end_date,
  ADD COLUMN visit_to TIME NULL AFTER visit_from;
