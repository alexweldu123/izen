import { Router } from 'express';
import type { CrisisResourceDTO } from '@izone/shared';
import { ok } from '../lib/api-helpers.js';

export const safetyRouter = Router();

// ⚠️  PLACEHOLDER CRISIS RESOURCES — these US defaults are engineering
//     placeholders. Real deployments MUST localize per region and have the
//     list + escalation paths reviewed by licensed clinicians + legal
//     (Phase 8). Do not ship these as-is.
const CRISIS_RESOURCES: CrisisResourceDTO[] = [
  {
    name: '988 Suicide & Crisis Lifeline',
    description: 'Free, confidential support for people in distress, 24/7 (US).',
    phone: '988',
    url: 'https://988lifeline.org',
    availability: '24/7',
  },
  {
    name: 'Crisis Text Line',
    description: 'Text a trained crisis counselor (US).',
    sms: 'Text HOME to 741741',
    url: 'https://www.crisistextline.org',
    availability: '24/7',
  },
  {
    name: 'Emergency services',
    description: 'If you are in immediate danger, call your local emergency number.',
    phone: '911',
    availability: '24/7',
  },
];

// Public — the "Get help now" affordance must work even when unauthenticated.
safetyRouter.get('/resources', (_req, res) => {
  res.json(
    ok({
      resources: CRISIS_RESOURCES,
      disclaimer:
        'These resources are US placeholders pending clinical and legal review. If you are in immediate danger, contact local emergency services.',
    }),
  );
});
