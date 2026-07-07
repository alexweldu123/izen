import { and, eq } from 'drizzle-orm';
import { db, conversations, sessions, therapistSelections, therapists } from '../db/index.js';

// Shared helpers for working out who a user is and whether a therapist and a
// member have an existing care relationship (so a therapist can only assign work
// to / read shared content from members they actually work with).

/** The therapist id linked to a user account, or null if the user isn't one. */
export async function therapistIdForUser(userId: string): Promise<string | null> {
  const [t] = await db
    .select({ id: therapists.id })
    .from(therapists)
    .where(eq(therapists.userId, userId))
    .limit(1);
  return t?.id ?? null;
}

/**
 * True if the member has any link to the therapist: they selected them, have a
 * conversation, or have booked a session. This gates assignment + shared-journal
 * access so therapists can't reach arbitrary members.
 */
export async function hasTherapistMemberRelationship(
  therapistId: string,
  memberId: string,
): Promise<boolean> {
  const [sel] = await db
    .select({ id: therapistSelections.id })
    .from(therapistSelections)
    .where(
      and(
        eq(therapistSelections.therapistId, therapistId),
        eq(therapistSelections.userId, memberId),
      ),
    )
    .limit(1);
  if (sel) return true;

  const [conv] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.therapistId, therapistId), eq(conversations.memberId, memberId)))
    .limit(1);
  if (conv) return true;

  const [sess] = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.therapistId, therapistId), eq(sessions.memberId, memberId)))
    .limit(1);
  return Boolean(sess);
}
