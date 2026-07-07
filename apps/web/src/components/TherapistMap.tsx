// Renders a Google Maps Embed (place mode) for a therapist's area. Uses the
// Embed API via a plain iframe — no JS SDK to load. Renders nothing if there's
// no location or no API key configured.
export function TherapistMap({
  city,
  region,
  country,
  name,
  heightClass = 'h-64',
}: {
  city: string | null;
  region: string | null;
  country: string | null;
  name: string;
  heightClass?: string;
}) {
  const key = import.meta.env['VITE_GOOGLE_MAPS_API_KEY'] as string | undefined;
  const query = [city, region, country].filter(Boolean).join(', ');
  if (!key || !query) return null;

  const src = `https://www.google.com/maps/embed/v1/place?key=AIzaSyB4pLcVWRti2xVXT6ET39yxUc-7j3ggKtY&q=${encodeURIComponent(query)}`;
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800">
      <iframe
        title={`Map of ${name}'s area (${query})`}
        src={src}
        className={`block w-full ${heightClass}`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
