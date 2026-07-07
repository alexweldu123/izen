// Display + calendar helpers. The API stores/serves UTC instants; we render
// them in the member's local time zone (the browser's, by default).

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** Friendly heading from a YYYY-MM-DD key (parsed as a local date, no tz shift). */
export function formatDayHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, d ?? 1, 12);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(dt);
}

// ─── Add-to-calendar ─────────────────────────────────────────────────────

interface CalEvent {
  title: string;
  startIso: string;
  durationMin: number;
  details?: string;
}

function toCalStamp(iso: string): string {
  // UTC basic format: YYYYMMDDTHHMMSSZ
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

export function googleCalendarUrl({ title, startIso, durationMin, details }: CalEvent): string {
  const start = toCalStamp(startIso);
  const end = toCalStamp(
    new Date(new Date(startIso).getTime() + durationMin * 60_000).toISOString(),
  );
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details: details ?? '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function icsDataUrl({ title, startIso, durationMin, details }: CalEvent): string {
  const start = toCalStamp(startIso);
  const end = toCalStamp(
    new Date(new Date(startIso).getTime() + durationMin * 60_000).toISOString(),
  );
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//izone//booking//EN',
    'BEGIN:VEVENT',
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${details ?? ''}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}
