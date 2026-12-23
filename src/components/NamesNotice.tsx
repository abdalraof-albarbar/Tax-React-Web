// Shown when the names of businesses, regions or employees did not arrive, so the ids are still visible.
export default function NamesNotice({ error, onRetry }: { error: string; onRetry: () => void }) {
  if (!error) return null;
  return (
    <p className="notice no-print" role="alert">
      لم تُحمّل بعض الأسماء. {error} <button type="button" className="text-button" onClick={onRetry}>إعادة المحاولة</button>
    </p>
  );
}
