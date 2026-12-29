-- =====================================================
-- Doctor Availability Schedule and Migration Updates
-- =====================================================

CREATE TABLE IF NOT EXISTS doctor_schedules (
  id           INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doctor_id    INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week  VARCHAR(15) NOT NULL CHECK (day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_doctor_schedules_doctor ON doctor_schedules(doctor_id);

-- Insert sample availability for existing doctors if table is empty
INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, is_available)
SELECT id, 'Monday', '09:00', '13:00', true FROM doctors
ON CONFLICT DO NOTHING;

INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, is_available)
SELECT id, 'Wednesday', '10:00', '14:00', true FROM doctors
ON CONFLICT DO NOTHING;

INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, is_available)
SELECT id, 'Friday', '09:00', '12:00', true FROM doctors
ON CONFLICT DO NOTHING;
