import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { client, db } from './index.js';
import {
  exercises,
  items,
  sessionSlots,
  therapists,
  users,
  type NewExercise,
  type NewItem,
  type NewSessionSlot,
  type NewTherapist,
} from './schema.js';

// ─── Admin user ──────────────────────────────────────────────────────────

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME ?? 'Site Administrator';
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env');
  }

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing.length > 0) {
    console.log(`= Admin already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await db.insert(users).values({ email, passwordHash, name, role: 'SUPER_ADMIN', active: true });
  console.log(`✓ Seeded super admin: ${email}`);
}

// ─── Example items ─────────────────────────────────────────────────────────

const now = () => new Date();

const itemSeeds: NewItem[] = [
  {
    slug: 'hello-world',
    status: 'PUBLISHED',
    sortOrder: 1,
    title: 'Hello World',
    summary: 'The first example item, rendered on the server.',
    body: 'This is the body of the first example item. Replace this with real content.',
    publishedAt: now(),
  },
  {
    slug: 'second-item',
    status: 'PUBLISHED',
    sortOrder: 2,
    title: 'Second Item',
    summary: 'Another example item to demonstrate listing and ordering.',
    body: 'This is the body of the second example item.',
    publishedAt: now(),
  },
];

async function seedItems() {
  for (const it of itemSeeds) {
    await db
      .insert(items)
      .values(it)
      .onConflictDoUpdate({
        target: items.slug,
        set: {
          status: it.status!,
          sortOrder: it.sortOrder!,
          title: it.title,
          summary: it.summary ?? null,
          body: it.body ?? null,
          publishedAt: it.publishedAt ?? null,
        },
      });
  }
  console.log(`✓ Upserted ${itemSeeds.length} example items`);
}

// ─── Example therapists (Phase 2 matching) ─────────────────────────────────
// Sample profiles spanning specialties, modalities, genders, and acuity so the
// matching engine has something realistic to rank. Photos/videos are omitted
// (the UI renders an initials avatar). Replace with real, verified profiles.

const therapistSeeds: NewTherapist[] = [
  {
    slug: 'amina-bekele',
    name: 'Dr. Amina Bekele',
    credentials: 'PhD',
    title: 'Clinical Psychologist',
    bio: 'Warm, structured therapy for anxiety and stress, with a focus on practical skills you can use between sessions.',
    gender: 'FEMALE',
    specialties: ['Anxiety', 'Stress', 'Trauma'],
    modalities: ['CBT', 'Mindfulness'],
    languages: ['English', 'Amharic'],
    yearsExperience: 12,
    handlesHighAcuity: true,
    acceptingNewClients: true,
    openSlots: 5,
  },
  {
    slug: 'samuel-tesfaye',
    name: 'Samuel Tesfaye',
    credentials: 'LCSW',
    title: 'Licensed Clinical Social Worker',
    bio: 'Collaborative, down-to-earth support for low mood and grief. We move at your pace.',
    gender: 'MALE',
    specialties: ['Depression', 'Grief'],
    modalities: ['Talk therapy', 'CBT'],
    languages: ['English'],
    yearsExperience: 8,
    handlesHighAcuity: true,
    acceptingNewClients: true,
    openSlots: 3,
  },
  {
    slug: 'maya-collins',
    name: 'Dr. Maya Collins',
    credentials: 'PsyD',
    title: 'Clinical Psychologist',
    bio: 'Trauma-focused care using EMDR and CBT, in a steady and safe space.',
    gender: 'FEMALE',
    specialties: ['Trauma', 'Anxiety'],
    modalities: ['EMDR', 'CBT'],
    languages: ['English', 'Spanish'],
    yearsExperience: 15,
    handlesHighAcuity: true,
    acceptingNewClients: true,
    openSlots: 2,
  },
  {
    slug: 'jordan-rivera',
    name: 'Jordan Rivera',
    credentials: 'LMFT',
    title: 'Marriage & Family Therapist',
    bio: 'Relationship and family work, plus everyday stress. I help you find clearer, kinder conversations.',
    gender: 'NONBINARY',
    specialties: ['Relationships', 'Stress'],
    modalities: ['Couples', 'Family', 'Talk therapy'],
    languages: ['English'],
    yearsExperience: 6,
    handlesHighAcuity: false,
    acceptingNewClients: true,
    openSlots: 6,
  },
  {
    slug: 'fatima-hassan',
    name: 'Dr. Fatima Hassan',
    credentials: 'PhD',
    title: 'Clinical Psychologist',
    bio: 'Mindfulness-based support for anxiety and depression, grounded in evidence and compassion.',
    gender: 'FEMALE',
    specialties: ['Anxiety', 'Depression', 'Stress'],
    modalities: ['Mindfulness', 'CBT'],
    languages: ['English', 'Arabic'],
    yearsExperience: 10,
    handlesHighAcuity: false,
    acceptingNewClients: true,
    openSlots: 4,
  },
  {
    slug: 'liam-osei',
    name: 'Liam Osei',
    credentials: 'LPC',
    title: 'Licensed Professional Counselor',
    bio: 'Help with sleep, stress, and anxiety using mindfulness and talk therapy.',
    gender: 'MALE',
    specialties: ['Sleep', 'Stress', 'Anxiety'],
    modalities: ['Mindfulness', 'Talk therapy'],
    languages: ['English'],
    yearsExperience: 5,
    handlesHighAcuity: false,
    acceptingNewClients: true,
    openSlots: 7,
  },
  {
    slug: 'noah-kim',
    name: 'Dr. Noah Kim',
    credentials: 'MD',
    title: 'Psychiatrist',
    bio: 'Medication and therapy for depression and sleep. Currently at capacity — check back soon.',
    gender: 'MALE',
    specialties: ['Depression', 'Sleep', 'Anxiety'],
    modalities: ['CBT', 'Talk therapy'],
    languages: ['English', 'Korean'],
    yearsExperience: 20,
    handlesHighAcuity: true,
    acceptingNewClients: false,
    openSlots: 0,
  },
  {
    slug: 'olivia-martinez',
    name: 'Alex Weldu',
    credentials: 'LCSW',
    title: 'Licensed Clinical Social Worker',
    bio: 'Support for trauma and stress, with a focus on practical coping skills.',
    gender: 'MALE',
    specialties: ['Trauma', 'Stress'],
    modalities: ['CBT', 'Talk therapy'],
    languages: ['English', 'Amharic'],
    yearsExperience: 9,
    handlesHighAcuity: true,
    acceptingNewClients: true,
    openSlots: 5,
  },
];

// Location + offered session formats per therapist (area-based matching).
const THERAPIST_LOCATIONS: Record<
  string,
  { city: string; region: string; country: string; sessionFormats: string[] }
> = {
  'amina-bekele': {
    city: 'New York',
    region: 'NY',
    country: 'US',
    sessionFormats: ['ONLINE', 'IN_PERSON'],
  },
  'samuel-tesfaye': { city: 'Brooklyn', region: 'NY', country: 'US', sessionFormats: ['ONLINE'] },
  'maya-collins': {
    city: 'Los Angeles',
    region: 'CA',
    country: 'US',
    sessionFormats: ['ONLINE', 'IN_PERSON'],
  },
  'jordan-rivera': {
    city: 'Austin',
    region: 'TX',
    country: 'US',
    sessionFormats: ['ONLINE', 'IN_PERSON'],
  },
  'fatima-hassan': { city: 'New York', region: 'NY', country: 'US', sessionFormats: ['ONLINE'] },
  'liam-osei': {
    city: 'Chicago',
    region: 'IL',
    country: 'US',
    sessionFormats: ['ONLINE', 'IN_PERSON'],
  },
  'noah-kim': { city: 'Los Angeles', region: 'CA', country: 'US', sessionFormats: ['ONLINE'] },
  'olivia-martinez': {
    city: 'Mekelle',
    region: 'Tigray',
    country: 'ET',
    sessionFormats: ['ONLINE', 'IN_PERSON'],
  },
};

async function seedTherapists() {
  for (const t of therapistSeeds) {
    const loc = THERAPIST_LOCATIONS[t.slug];
    await db
      .insert(therapists)
      .values({ ...t, ...loc })
      .onConflictDoUpdate({
        target: therapists.slug,
        set: {
          name: t.name,
          credentials: t.credentials!,
          title: t.title!,
          bio: t.bio!,
          gender: t.gender,
          specialties: t.specialties!,
          modalities: t.modalities!,
          languages: t.languages!,
          yearsExperience: t.yearsExperience!,
          handlesHighAcuity: t.handlesHighAcuity!,
          acceptingNewClients: t.acceptingNewClients!,
          openSlots: t.openSlots!,
          ...(loc
            ? {
                city: loc.city,
                region: loc.region,
                country: loc.country,
                sessionFormats: loc.sessionFormats,
              }
            : {}),
        },
      });
  }
  console.log(`✓ Upserted ${therapistSeeds.length} therapists`);
}

// ─── Therapist login accounts (Phase 4a messaging) ─────────────────────────
// Each therapist gets a user account (role THERAPIST) so they can reply to
// messages. Idempotent: created once, then linked via therapists.user_id.

async function seedTherapistAccounts() {
  const password = process.env.SEED_THERAPIST_PASSWORD ?? 'Therapist!2026';
  const passwordHash = await bcrypt.hash(password, 12);
  const rows = await db.select().from(therapists);
  for (const t of rows) {
    const email = `${t.slug}@therapists.izone.local`;
    let [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (!u) {
      [u] = await db
        .insert(users)
        .values({ email, passwordHash, name: t.name, role: 'THERAPIST', active: true })
        .returning({ id: users.id });
    }
    if (u && t.userId !== u.id) {
      await db.update(therapists).set({ userId: u.id }).where(eq(therapists.id, t.id));
    }
  }
  console.log(`✓ Ensured ${rows.length} therapist login accounts (password: ${password})`);
}

// ─── Availability slots (Phase 3 booking) ──────────────────────────────────
// Generate bookable slots for the next two weeks (weekdays, a few times a day)
// for every accepting therapist. Stored as UTC instants; idempotent via the
// (therapist, starts_at) unique constraint.

async function seedSlots() {
  const accepting = await db
    .select({ id: therapists.id })
    .from(therapists)
    .where(eq(therapists.acceptingNewClients, true));

  const now = new Date();
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const hoursUtc = [15, 16, 17, 18, 19]; // ~ daytime across US time zones

  const rows: NewSessionSlot[] = [];
  for (const t of accepting) {
    for (let d = 1; d <= 14; d++) {
      const day = new Date(base);
      day.setUTCDate(base.getUTCDate() + d);
      const dow = day.getUTCDay();
      if (dow === 0 || dow === 6) continue; // weekdays only
      for (const h of hoursUtc) {
        const startsAt = new Date(day);
        startsAt.setUTCHours(h, 0, 0, 0);
        if (startsAt.getTime() <= now.getTime()) continue;
        rows.push({ therapistId: t.id, startsAt, durationMin: 50, status: 'OPEN' });
      }
    }
  }

  for (const r of rows) {
    await db.insert(sessionSlots).values(r).onConflictDoNothing();
  }
  console.log(`✓ Ensured ${rows.length} session slots across ${accepting.length} therapists`);
}

// ─── Exercise library (Phase 5 self-guided tools) ──────────────────────────

const exerciseSeeds: NewExercise[] = [
  {
    slug: 'box-breathing',
    title: 'Box breathing',
    category: 'BREATHING',
    durationMin: 3,
    summary: 'Steady your nervous system with paced 4-4-4-4 breathing.',
    steps: [
      'Sit comfortably and let your shoulders drop.',
      'Breathe in through your nose for a count of 4.',
      'Hold gently for 4.',
      'Breathe out slowly for 4.',
      'Hold empty for 4. Repeat for a few rounds.',
    ],
  },
  {
    slug: 'grounding-54321',
    title: '5-4-3-2-1 grounding',
    category: 'GROUNDING',
    durationMin: 5,
    summary: 'Anchor to the present moment using your five senses.',
    steps: [
      'Name 5 things you can see.',
      'Name 4 things you can feel.',
      'Name 3 things you can hear.',
      'Name 2 things you can smell.',
      'Name 1 thing you can taste.',
    ],
  },
  {
    slug: 'thought-record',
    title: 'Thought record',
    category: 'CBT',
    durationMin: 10,
    summary: 'Catch an unhelpful thought and look at it from another angle.',
    steps: [
      'Write the situation that bothered you.',
      'Write the automatic thought and how strongly you believe it.',
      'List evidence for and against the thought.',
      'Write a more balanced alternative thought.',
    ],
  },
  {
    slug: 'body-scan',
    title: 'Short body scan',
    category: 'MINDFULNESS',
    durationMin: 8,
    summary: 'Gently move your attention through the body, without judging.',
    steps: [
      'Lie or sit comfortably and close your eyes.',
      'Bring attention to your feet, noticing any sensations.',
      'Slowly move upward — legs, torso, arms, shoulders, face.',
      'If your mind wanders, gently return to the body.',
    ],
  },
  {
    slug: 'worry-window',
    title: 'Worry window',
    category: 'CBT',
    durationMin: 7,
    summary: 'Contain worry to a set time so it takes up less of your day.',
    steps: [
      'Pick a 15-minute window later today for worrying.',
      'When a worry shows up now, jot it down and set it aside.',
      'During the window, review the list and problem-solve what you can.',
    ],
  },
  {
    slug: 'self-compassion-break',
    title: 'Self-compassion break',
    category: 'MINDFULNESS',
    durationMin: 4,
    summary: 'Offer yourself the kindness you’d give a friend.',
    steps: [
      'Acknowledge: “This is a moment of difficulty.”',
      'Remember: “Difficulty is part of being human.”',
      'Place a hand on your heart and offer yourself a kind wish.',
    ],
  },
  {
    slug: 'extended-breathing',
    title: 'Extended exhale breathing',
    category: 'BREATHING',
    durationMin: 6,
    summary: 'Lengthen the out-breath to signal calm to your body.',
    steps: [
      'Breathe in through your nose for 4.',
      'Breathe out slowly for 6–8.',
      'Continue for several minutes, keeping the exhale longest.',
    ],
  },
  {
    slug: 'grounding-object',
    title: 'Grounding with an object',
    category: 'GROUNDING',
    durationMin: 2,
    summary: 'Use a nearby object to come back to the here and now.',
    steps: [
      'Pick up an object within reach.',
      'Notice its weight, texture, temperature, and color.',
      'Describe it to yourself in detail for a minute.',
    ],
  },
];

async function seedExercises() {
  for (const e of exerciseSeeds) {
    await db
      .insert(exercises)
      .values(e)
      .onConflictDoUpdate({
        target: exercises.slug,
        set: {
          title: e.title,
          category: e.category,
          durationMin: e.durationMin,
          summary: e.summary!,
          steps: e.steps!,
        },
      });
  }
  console.log(`✓ Upserted ${exerciseSeeds.length} exercises`);
}

// ─── Orchestrator ────────────────────────────────────────────────────────

async function main() {
  await seedAdmin();
  await seedItems();
  await seedTherapists();
  await seedTherapistAccounts();
  await seedSlots();
  await seedExercises();
  await client.end();
  console.log('\nSeed complete.');
}

main().catch(async (err) => {
  console.error(err);
  await client.end().catch(() => {});
  process.exit(1);
});
