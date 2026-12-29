BEGIN;

ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_status_check;

ALTER TABLE appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('scheduled', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show'));

DROP INDEX IF EXISTS uq_appt_doctor_slot;

CREATE UNIQUE INDEX uq_appt_doctor_slot
  ON appointments (doctor_id, appointment_date, appointment_time)
  WHERE status IN ('scheduled', 'checked_in', 'in_consultation', 'completed');

COMMIT;
