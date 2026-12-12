import { BusinessHour, ScheduleBlock, Appointment, Professional } from '../types';

/**
 * Converts "HH:MM" to total minutes from midnight
 */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + (minutes || 0);
}

/**
 * Converts total minutes from midnight to "HH:MM"
 */
export function minutesToTime(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export interface TimeInterval {
  startMinutes: number;
  endMinutes: number;
}

/**
 * Mathematical Overlap Condition:
 * Overlap <=> (Start_A < End_B) && (End_A > Start_B)
 */
export function checkIntervalOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number
): boolean {
  return startA < endB && endA > startB;
}

export interface SlotAvailability {
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  available: boolean;
  reason?: 'PAST' | 'OUTSIDE_HOURS' | 'LUNCH_BREAK' | 'BLOCK' | 'APPOINTMENT';
  availableProfessionalIds?: string[];
}

/**
 * Calculates candidate time slots for a given date, service duration and professional.
 *
 * @param dateStr "YYYY-MM-DD"
 * @param serviceDurationMinutes duration in minutes (e.g. 45, 60, 90)
 * @param businessHours weekly hours config
 * @param scheduleBlocks manual blocks/holidays
 * @param existingAppointments active appointments (PENDENTE or CONFIRMADO)
 * @param stepMinutes interval between start times, default 30 mins
 * @param selectedProfessionalId optional specific professional or 'ANY'
 * @param eligibleProfessionals list of active professionals who can perform this service
 */
export function calculateAvailableSlots(
  dateStr: string,
  serviceDurationMinutes: number,
  businessHours: BusinessHour[],
  scheduleBlocks: ScheduleBlock[],
  existingAppointments: Appointment[],
  stepMinutes: number = 30,
  selectedProfessionalId?: string | 'ANY',
  eligibleProfessionals?: Professional[]
): SlotAvailability[] {
  // Parse target date and day of week
  const [year, month, day] = dateStr.split('-').map(Number);
  const targetDate = new Date(year, month - 1, day);
  const dayOfWeek = targetDate.getDay(); // 0 = Sunday, 1 = Monday, etc.

  // 1. Check business hours for this day of week
  const dayConfig = businessHours.find((bh) => bh.dayOfWeek === dayOfWeek);
  if (!dayConfig || !dayConfig.isOpen) {
    return [];
  }

  const workStartMin = timeToMinutes(dayConfig.startTime);
  const workEndMin = timeToMinutes(dayConfig.endTime);

  // Lunch / Break interval if configured
  const lunchStartMin = dayConfig.hasBreak && dayConfig.breakStart ? timeToMinutes(dayConfig.breakStart) : null;
  const lunchEndMin = dayConfig.hasBreak && dayConfig.breakEnd ? timeToMinutes(dayConfig.breakEnd) : null;

  // 2. Active appointments for this date (PENDENTE or CONFIRMADO)
  const dayAppointments = existingAppointments.filter(
    (app) =>
      app.date === dateStr &&
      (app.status === 'PENDENTE' || app.status === 'CONFIRMADO')
  );

  // 3. Schedule blocks for this date
  const dayBlocks = scheduleBlocks.filter((b) => b.date === dateStr);

  // Current time check for "today"
  const now = new Date();
  const isToday =
    now.getFullYear() === year &&
    now.getMonth() === month - 1 &&
    now.getDate() === day;
  const currentMinutesFromMidnight = now.getHours() * 60 + now.getMinutes();

  const slots: SlotAvailability[] = [];

  // Generate candidate slots within working hours
  for (
    let slotStart = workStartMin;
    slotStart + serviceDurationMinutes <= workEndMin;
    slotStart += stepMinutes
  ) {
    const slotEnd = slotStart + serviceDurationMinutes;
    const startTimeStr = minutesToTime(slotStart);
    const endTimeStr = minutesToTime(slotEnd);

    // Rule A: Past time check if date is today (with 10-min buffer)
    if (isToday && slotStart <= currentMinutesFromMidnight + 10) {
      slots.push({
        startTime: startTimeStr,
        endTime: endTimeStr,
        available: false,
        reason: 'PAST',
      });
      continue;
    }

    // Rule B: Overlap with lunch break
    if (
      lunchStartMin !== null &&
      lunchEndMin !== null &&
      checkIntervalOverlap(slotStart, slotEnd, lunchStartMin, lunchEndMin)
    ) {
      slots.push({
        startTime: startTimeStr,
        endTime: endTimeStr,
        available: false,
        reason: 'LUNCH_BREAK',
      });
      continue;
    }

    // Helper: checks if a specific professional has block or appointment overlap
    const checkProfessionalConflict = (profId?: string) => {
      // Check blocks: either general salon block (no profId) or specific to this prof
      for (const block of dayBlocks) {
        if (!block.professionalId || (profId && block.professionalId === profId)) {
          if (block.isAllDay) return true;
          const bStart = timeToMinutes(block.startTime);
          const bEnd = timeToMinutes(block.endTime);
          if (checkIntervalOverlap(slotStart, slotEnd, bStart, bEnd)) return true;
        }
      }

      // Check appointments: either matched by profId or unassigned
      for (const app of dayAppointments) {
        // If appointment has no professionalId or matches this profId
        const matchProf = !app.professionalId || !profId || app.professionalId === profId;
        if (matchProf) {
          const aStart = timeToMinutes(app.startTime);
          const aEnd = timeToMinutes(app.endTime);
          if (checkIntervalOverlap(slotStart, slotEnd, aStart, aEnd)) return true;
        }
      }
      return false;
    };

    // Scenario 1: Specific professional selected
    if (selectedProfessionalId && selectedProfessionalId !== 'ANY') {
      const hasConflict = checkProfessionalConflict(selectedProfessionalId);
      if (hasConflict) {
        slots.push({
          startTime: startTimeStr,
          endTime: endTimeStr,
          available: false,
          reason: 'APPOINTMENT',
        });
      } else {
        slots.push({
          startTime: startTimeStr,
          endTime: endTimeStr,
          available: true,
          availableProfessionalIds: [selectedProfessionalId],
        });
      }
      continue;
    }

    // Scenario 2: "ANY" / No preference, with eligible professionals list
    if (eligibleProfessionals && eligibleProfessionals.length > 0) {
      const freeProfs: string[] = [];
      for (const prof of eligibleProfessionals) {
        if (!checkProfessionalConflict(prof.id)) {
          freeProfs.push(prof.id);
        }
      }

      if (freeProfs.length > 0) {
        slots.push({
          startTime: startTimeStr,
          endTime: endTimeStr,
          available: true,
          availableProfessionalIds: freeProfs,
        });
      } else {
        slots.push({
          startTime: startTimeStr,
          endTime: endTimeStr,
          available: false,
          reason: 'APPOINTMENT',
        });
      }
      continue;
    }

    // Scenario 3: Fallback (single professional or global check)
    let blocked = false;
    for (const block of dayBlocks) {
      if (block.isAllDay) {
        blocked = true;
        break;
      }
      const blockStart = timeToMinutes(block.startTime);
      const blockEnd = timeToMinutes(block.endTime);
      if (checkIntervalOverlap(slotStart, slotEnd, blockStart, blockEnd)) {
        blocked = true;
        break;
      }
    }
    if (blocked) {
      slots.push({
        startTime: startTimeStr,
        endTime: endTimeStr,
        available: false,
        reason: 'BLOCK',
      });
      continue;
    }

    let hasConflict = false;
    for (const app of dayAppointments) {
      const appStart = timeToMinutes(app.startTime);
      const appEnd = timeToMinutes(app.endTime);
      if (checkIntervalOverlap(slotStart, slotEnd, appStart, appEnd)) {
        hasConflict = true;
        break;
      }
    }
    if (hasConflict) {
      slots.push({
        startTime: startTimeStr,
        endTime: endTimeStr,
        available: false,
        reason: 'APPOINTMENT',
      });
      continue;
    }

    slots.push({
      startTime: startTimeStr,
      endTime: endTimeStr,
      available: true,
    });
  }

  return slots;
}
