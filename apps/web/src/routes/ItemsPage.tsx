import { Helmet } from 'react-helmet-async';
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { apiFetch, type ItemDTO } from '../lib/api';

export async function itemsLoader({ request }: LoaderFunctionArgs) {
  const data = await apiFetch<{ items: ItemDTO[] }>(request, '/api/items');
  return { items: data.items };
}

type ItemsLoaderData = Awaited<ReturnType<typeof itemsLoader>>;

export function ItemsPage() {
  const { items } = useLoaderData() as ItemsLoaderData;

  return (
    <>
      <Helmet>
        <title>Items · My App</title>
        <meta name="description" content="Browse all items." />
      </Helmet>

      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Items</h1>

      {items.length === 0 ? (
        <p className="mt-6 text-neutral-600 dark:text-neutral-400">No items yet.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.slug}>
              <Link
                to={`/items/${item.slug}`}
                className="group hover:border-primary-300 flex h-full flex-col rounded-xl border border-neutral-200 p-5 transition hover:shadow-md dark:border-neutral-800"
              >
                {item.coverImage?.url && (
                  <img
                    src={item.coverImage.url}
                    alt={item.coverImage.alt ?? item.title}
                    width={item.coverImage.width ?? undefined}
                    height={item.coverImage.height ?? undefined}
                    loading="lazy"
                    className="mb-4 aspect-video w-full rounded-lg object-cover"
                  />
                )}
                <h2 className="group-hover:text-primary-700 dark:group-hover:text-primary-400 text-lg font-semibold">
                  {item.title}
                </h2>
                <p className="mt-1 flex-1 text-sm text-neutral-600 dark:text-neutral-400">
                  {item.summary}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
