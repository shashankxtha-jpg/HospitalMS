const pool = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /api/v1/availability
 * Get available slots for a doctor on a specific date.
 *
 * Query params:
 *   - doctorId: doctor's ID (required for patients)
 *   - date: YYYY-MM-DD format
 *
 * Response: { availableSlots: [{ start, end, booked: [] }] }
 */
const getDoctorAvailability = asyncHandler(async (req, res) => {
  const { doctorId, date } = req.query;

  if (!doctorId || !date) {
    throw new AppError('doctorId and date query parameters are required', 400);
  }

  const targetDate = new Date(date + 'T00:00:00');
  if (isNaN(targetDate.getTime())) {
    throw new AppError('Invalid date format, use YYYY-MM-DD', 400);
  }

  // 1. Get the doctor's weekly schedule
  const scheduleResult = await pool.query(
    `SELECT day_of_week, start_time, end_time
       FROM doctor_schedules
      WHERE doctor_id = $1 AND is_available = true`,
    [parseInt(doctorId)]
  );

  if (scheduleResult.rows.length === 0) {
    return res.status(200).json({
      success: true,
      data: { availableSlots: [], message: 'No scheduled availability for this doctor' },
    });
  }

  // 2. Determine the day of the week for the requested date
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayOfWeek = dayNames[targetDate.getDay()];

  // 3. Filter schedule for that specific day
  const daySchedule = scheduleResult.rows.find(s => s.day_of_week === dayOfWeek);

  if (!daySchedule) {
    return res.status(200).json({
      success: true,
      data: { availableSlots: [], message: 'Doctor is not available on this day' },
    });
  }

  // 4. Check existing appointments for that doctor on that date to find busy slots
  const apptResult = await pool.query(
    `SELECT appointment_time
       FROM appointments
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status IN ('scheduled', 'checked_in', 'in_consultation')`,
    [parseInt(doctorId), targetDate.toISOString().slice(0, 10)]
  );

  const bookedTimes = new Set();
  apptResult.rows.forEach(row => {
    if (row.appointment_time) {
      // Normalize time value to HH:MM
      const timeStr = row.appointment_time.toString();
      const normalized = timeStr.startsWith('0') ? timeStr.slice(1) : timeStr;
      bookedTimes.add(normalized);
    }
  });

  // 5. Return the available window plus booked times
  const startTime = daySchedule.start_time.toString();
  const endTime = daySchedule.end_time.toString();

  const availableSlots = [{
    start: startTime.slice(0, 5),
    end: endTime.slice(0, 5),
    booked: [...bookedTimes],
  }];

  return res.status(200).json({
    success: true,
    data: { availableSlots, dayOfWeek },
  });
});

module.exports = { getDoctorAvailability };