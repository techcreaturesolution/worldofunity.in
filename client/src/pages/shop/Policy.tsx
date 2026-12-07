import { useParams } from 'react-router-dom';
import { Loading } from '../../components/ui';
import { useShop } from '../../lib/settings';

const TITLES: Record<string, string> = { shipping: 'Shipping policy', returns: 'Returns & refunds', privacy: 'Privacy policy', terms: 'Terms of sale' };

export default function Policy() {
  const { page = 'terms' } = useParams();
  const { settings } = useShop();
  if (!settings) return <Loading />;
  const text = settings.policies[page as keyof typeof settings.policies] || '';
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-4 text-2xl font-bold">{TITLES[page] || 'Policy'}</h1>
      <div className="card whitespace-pre-line p-6 text-sm leading-relaxed text-slate-700">{text}</div>
      {page === 'returns' && <p className="mt-4 text-sm text-slate-500">Return window: {settings.returnWindowDays} days from delivery.</p>}
    </div>
  );
}
