import { Router, type Request } from 'express';
import { desc, eq } from 'drizzle-orm';
import {
  instrumentKeySchema,
  submitAssessmentSchema,
  type AssessmentResultDTO,
} from '@izone/shared';
import { db, assessments, riskEvents, type Assessment } from '../db/index.js';
import { ok } from '../lib/api-helpers.js';
import { BadRequest, NotFound } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getInstrument,
  maxScore,
  toInstrumentDTO,
  INSTRUMENT_DEFINITIONS,
} from '../modules/screening/instruments.js';
import {
  scoreInstrument,
  bandInterpretation,
  recommendedPath,
} from '../modules/screening/scoring.js';
import { evaluateSafety } from '../modules/screening/safety.js';

export const screeningRouter = Router();

// ─── Public: serve the instrument item sets (no PHI) ───────────────────────

screeningRouter.get('/instruments', (_req, res) => {
  const data = Object.values(INSTRUMENT_DEFINITIONS).map(toInstrumentDTO);
  res.json(ok({ instruments: data }));
});

screeningRouter.get('/instruments/:key', (req: Request<{ key: string }>, res, next) => {
  try {
    const parsed = instrumentKeySchema.safeParse(req.params.key);
    if (!parsed.success) throw NotFound('Unknown instrument');
    res.json(ok(toInstrumentDTO(getInstrument(parsed.data))));
  } catch (err) {
    next(err);
  }
});

// ─── Build a result DTO from a stored (immutable) assessment row ────────────
// Scoring inputs are frozen, so the safety action is recomputed deterministically
// on read — we never persist a *new* risk event when simply fetching a result.

function toResultDTO(row: Assessment): AssessmentResultDTO {
  const def = getInstrument(row.instrument);
  const { safetyAction } = evaluateSafety({
    instrument: row.instrument,
    answers: row.answers,
    severityBand: row.severityBand,
  });
  return {
    id: row.id,
    instrument: row.instrument,
    totalScore: row.totalScore,
    maxScore: maxScore(def),
    severityBand: row.severityBand,
    interpretation: bandInterpretation(row.instrument, row.severityBand),
    recommendedPath: recommendedPath(row.severityBand, safetyAction.level === 'URGENT'),
    safetyAction,
    createdAt: row.createdAt.toISOString(),
  };
}

// ─── Auth: submit a screening, score server-side, run safety triage ────────

screeningRouter.post(
  '/assessments',
  requireAuth,
  validate(submitAssessmentSchema),
  async (req, res, next) => {
    try {
      const { instrument, answers } = req.body as {
        instrument: 'GAD7' | 'PHQ9';
        answers: number[];
      };
      const def = getInstrument(instrument);
      if (answers.length !== def.items.length) {
        throw BadRequest(
          `${instrument} expects ${def.items.length} answers, received ${answers.length}`,
        );
      }

      // Authoritative server-side scoring — clients never send a score.
      const { totalScore, severityBand } = scoreInstrument(instrument, answers);
      const safety = evaluateSafety({ instrument, answers, severityBand });

      // Persist the immutable assessment, then append a risk event if triage
      // produced one. Both in one transaction so the audit trail can't drift.
      const result = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(assessments)
          .values({ userId: req.user!.sub, instrument, answers, totalScore, severityBand })
          .returning();
        if (safety.riskEvent) {
          await tx.insert(riskEvents).values({
            userId: req.user!.sub,
            assessmentId: created!.id,
            type: safety.riskEvent.type,
            severity: safety.riskEvent.severity,
            detail: safety.riskEvent.detail,
          });
        }
        return created!;
      });

      res.status(201).json(ok(toResultDTO(result)));
    } catch (err) {
      next(err);
    }
  },
);

// ─── Auth: list the member's own assessments ───────────────────────────────

screeningRouter.get('/assessments', requireAuth, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(assessments)
      .where(eq(assessments.userId, req.user!.sub))
      .orderBy(desc(assessments.createdAt));
    res.json(ok({ assessments: rows.map(toResultDTO) }));
  } catch (err) {
    next(err);
  }
});

// ─── Auth: fetch one result (band + recommended path + safety action) ──────

screeningRouter.get(
  '/assessments/:id',
  requireAuth,
  async (req: Request<{ id: string }>, res, next) => {
    try {
      const id = req.params.id;
      if (!id) throw NotFound('Assessment not found');
      const [row] = await db.select().from(assessments).where(eq(assessments.id, id)).limit(1);
      // Don't leak another member's record — scope to the owner.
      if (!row || row.userId !== req.user!.sub) throw NotFound('Assessment not found');
      res.json(ok(toResultDTO(row)));
    } catch (err) {
      next(err);
    }
  },
);
