import type { SessionDTO, SessionReminderDTO } from '@izone/shared';
import type { Session, SessionReminder, Therapist } from '../../db/schema.js';
import { toTherapistDTO } from '../matching/dto.js';
import { PREP_PROMPT } from './scheduling.js';

export function toSessionDTO(
  session: Session,
  therapist: Therapist,
  reminders: SessionReminder[],
): SessionDTO {
  return {
    id: session.id,
    therapist: toTherapistDTO(therapist),
    startsAt: session.startsAt.toISOString(),
    durationMin: session.durationMin,
    timezone: session.timezone,
    format: session.format as SessionDTO['format'],
    status: session.status,
    prepNote: session.prepNote ?? null,
    prepPrompt: PREP_PROMPT,
    lateChange: session.lateChange,
    createdAt: session.createdAt.toISOString(),
    reminders: reminders
      .slice()
      .sort((a, b) => a.sendAt.getTime() - b.sendAt.getTime())
      .map(
        (r): SessionReminderDTO => ({
          channel: r.channel as SessionReminderDTO['channel'],
          sendAt: r.sendAt.toISOString(),
          status: r.status,
        }),
      ),
  };
}
