import { Router, type Request } from 'express';
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm';
import {
  sendMessageSchema,
  startConversationSchema,
  type ConversationDTO,
  type ConversationThreadDTO,
  type MessageDTO,
  type MessageSenderRole,
} from '@izone/shared';
import {
  db,
  conversations,
  messages,
  therapists,
  users,
  type Conversation,
  type Message,
} from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { BadRequest, Forbidden, NotFound } from '../lib/errors.js';
import { decryptMessage, encryptMessage } from '../lib/crypto.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

export const conversationsRouter = Router();

const RESPONSE_EXPECTATION =
  'Your therapist typically replies within 1 business day. Messaging isn’t for emergencies — if you’re in crisis, use “Get help now”.';
const ATTACHMENTS_POLICY =
  'Attachments aren’t supported here yet. Please don’t share documents, photos, or sensitive files in messages — bring them to your session instead.';

// A viewer is either the member or the therapist of a conversation. Therapist
// identity is derived from the therapist row linked to the user — authoritative,
// regardless of the JWT role claim.
interface Viewer {
  userId: string;
  role: MessageSenderRole;
  therapistId: string | null;
}

async function resolveViewer(userId: string): Promise<Viewer> {
  const [t] = await db
    .select({ id: therapists.id })
    .from(therapists)
    .where(eq(therapists.userId, userId))
    .limit(1);
  return t
    ? { userId, role: 'THERAPIST', therapistId: t.id }
    : { userId, role: 'MEMBER', therapistId: null };
}

function canAccess(conv: Conversation, viewer: Viewer): boolean {
  return viewer.role === 'THERAPIST'
    ? conv.therapistId === viewer.therapistId
    : conv.memberId === viewer.userId;
}

const otherRole = (role: MessageSenderRole): MessageSenderRole =>
  role === 'MEMBER' ? 'THERAPIST' : 'MEMBER';

async function toConversationDTO(conv: Conversation, viewer: Viewer): Promise<ConversationDTO> {
  const [therapist] = await db
    .select()
    .from(therapists)
    .where(eq(therapists.id, conv.therapistId))
    .limit(1);

  let counterpartName = therapist?.name ?? 'Therapist';
  if (viewer.role === 'THERAPIST') {
    const [m] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, conv.memberId))
      .limit(1);
    counterpartName = m?.name ?? 'Member';
  }

  const unreadRows = await db
    .select({ unread: count() })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conv.id),
        eq(messages.senderRole, otherRole(viewer.role)),
        isNull(messages.readAt),
      ),
    );
  const unread = Number(unreadRows[0]?.unread ?? 0);

  return {
    id: conv.id,
    memberId: conv.memberId,
    therapist: {
      slug: therapist!.slug,
      name: therapist!.name,
      photoUrl: therapist!.photoUrl ?? null,
    },
    counterpartName,
    lastMessageAt: conv.lastMessageAt?.toISOString() ?? null,
    unreadCount: unread,
    responseExpectation: RESPONSE_EXPECTATION,
  };
}

function toMessageDTO(m: Message): MessageDTO {
  return {
    id: m.id,
    senderRole: m.senderRole as MessageSenderRole,
    body: decryptMessage(m.body),
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt?.toISOString() ?? null,
  };
}

// ─── List the viewer's conversations ───────────────────────────────────────

conversationsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const viewer = await resolveViewer(req.user!.sub);
    const where =
      viewer.role === 'THERAPIST'
        ? eq(conversations.therapistId, viewer.therapistId!)
        : eq(conversations.memberId, viewer.userId);
    const rows = await db
      .select()
      .from(conversations)
      .where(where)
      .orderBy(desc(conversations.lastMessageAt), desc(conversations.createdAt));
    const data = await Promise.all(rows.map((c) => toConversationDTO(c, viewer)));
    res.json(ok({ conversations: data }));
  } catch (err) {
    next(err);
  }
});

// ─── Start (or reuse) a conversation — members only ────────────────────────

conversationsRouter.post(
  '/',
  requireAuth,
  validate(startConversationSchema),
  async (req, res, next) => {
    try {
      const viewer = await resolveViewer(req.user!.sub);
      if (viewer.role !== 'MEMBER') throw Forbidden('Only members can start a conversation');
      const { therapistId } = req.body as { therapistId: string };

      const [therapist] = await db
        .select()
        .from(therapists)
        .where(and(eq(therapists.id, therapistId), eq(therapists.active, true)))
        .limit(1);
      if (!therapist) throw NotFound('Therapist not found');

      let [conv] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.memberId, viewer.userId),
            eq(conversations.therapistId, therapistId),
          ),
        )
        .limit(1);
      if (!conv) {
        [conv] = await db
          .insert(conversations)
          .values({ memberId: viewer.userId, therapistId })
          .returning();
      }

      res.status(201).json(ok({ conversation: await toConversationDTO(conv!, viewer) }));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Open a thread (decrypt messages; mark counterpart's as read) ──────────

conversationsRouter.get('/:id', requireAuth, async (req: Request<{ id: string }>, res, next) => {
  try {
    const id = req.params.id;
    if (!id) throw NotFound('Conversation not found');
    const viewer = await resolveViewer(req.user!.sub);
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
    if (!conv || !canAccess(conv, viewer)) throw NotFound('Conversation not found');

    // Mark incoming (counterpart) messages as read.
    await db
      .update(messages)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(messages.conversationId, conv.id),
          eq(messages.senderRole, otherRole(viewer.role)),
          isNull(messages.readAt),
        ),
      );

    const rows = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conv.id))
      .orderBy(asc(messages.createdAt));

    const thread: ConversationThreadDTO = {
      conversation: await toConversationDTO(conv, viewer),
      viewerRole: viewer.role,
      messages: rows.map(toMessageDTO),
      attachmentsPolicy: ATTACHMENTS_POLICY,
    };
    res.json(ok(thread));
  } catch (err) {
    next(err);
  }
});

// ─── Send a message ────────────────────────────────────────────────────────

conversationsRouter.post(
  '/:id/messages',
  requireAuth,
  validate(sendMessageSchema),
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Conversation not found');
      const viewer = await resolveViewer(req.user!.sub);
      const [conv] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
      if (!conv || !canAccess(conv, viewer)) throw NotFound('Conversation not found');

      const { body } = req.body as { body: string };
      if (!body.trim()) throw BadRequest('Message cannot be empty');

      const now = new Date();
      const created = await db.transaction(async (tx) => {
        const [msg] = await tx
          .insert(messages)
          .values({
            conversationId: conv.id,
            senderRole: viewer.role,
            senderUserId: viewer.userId,
            body: encryptMessage(body.trim()),
          })
          .returning();
        await tx
          .update(conversations)
          .set({ lastMessageAt: now })
          .where(eq(conversations.id, conv.id));
        return msg!;
      });

      res.status(201).json(ok(toMessageDTO(created)));
    } catch (err) {
      next(err);
    }
  },
);
