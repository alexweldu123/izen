import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { apiFetch, type ItemDTO } from '../lib/api';

export async function itemDetailLoader({ request, params }: LoaderFunctionArgs) {
  const slug = params['slug'];
  if (!slug) return { item: null as ItemDTO | null };
  try {
    const item = await apiFetch<ItemDTO>(request, `/api/items/${slug}`);
    return { item };
  } catch (err) {
    if (err instanceof Response && err.status === 404) {
      return { item: null as ItemDTO | null };
    }
    throw err;
  }
}

type ItemDetailLoaderData = Awaited<ReturnType<typeof itemDetailLoader>>;

export function ItemDetailPage() {
  const { item } = useLoaderData() as ItemDetailLoaderData;

  if (!item) {
    return (
      <>
        <Helmet>
          <title>Not found · My App</title>
        </Helmet>
        <h1 className="text-2xl font-bold">Not found</h1>
        <p className="mt-4">
          <Link to="/items" className="text-primary-700 dark:text-primary-400 underline">
            Back to items
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>{`${item.title} · My App`}</title>
        <meta name="description" content={item.summary} />
        <meta property="og:title" content={item.title} />
        <meta property="og:description" content={item.summary} />
        <meta property="og:type" content="article" />
        {item.coverImage?.url && <meta property="og:image" content={item.coverImage.url} />}
      </Helmet>

      <nav aria-label="Breadcrumb" className="text-sm">
        <Link to="/items" className="text-primary-700 dark:text-primary-400 hover:underline">
          Items
        </Link>
      </nav>

      <article className="mt-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{item.title}</h1>
        <p className="mt-3 text-lg text-neutral-600 dark:text-neutral-400">{item.summary}</p>

        {item.coverImage?.url && (
          <img
            src={item.coverImage.url}
            alt={item.coverImage.alt ?? item.title}
            width={item.coverImage.width ?? undefined}
            height={item.coverImage.height ?? undefined}
            className="mt-8 aspect-video w-full rounded-xl object-cover"
          />
        )}

        <div className="mt-8 leading-relaxed whitespace-pre-line text-neutral-800 dark:text-neutral-200">
          {item.body}
        </div>
      </article>
    </>
  );
}
