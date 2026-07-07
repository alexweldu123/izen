import { Helmet } from 'react-helmet-async';
import { CrisisResources } from '../components/CrisisResources';

export function SafetyPage() {
  return (
    <div className="max-w-2xl">
      <Helmet>
        <title>Get help now · izone</title>
        <meta name="description" content="Crisis resources and immediate support." />
      </Helmet>
      <h1 className="text-3xl font-bold tracking-tight">You're not alone</h1>
      <p className="mt-3 text-neutral-600 dark:text-neutral-400">
        If you are in crisis or thinking about harming yourself, please reach out now. These
        resources are free and confidential.
      </p>
      <div className="mt-8">
        <CrisisResources />
      </div>
    </div>
  );
}
