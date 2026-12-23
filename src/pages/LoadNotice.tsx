type Props = { state: { loading: boolean; error?: string; reload: () => void } };

export default function LoadNotice({ state }: Props) {
  if (state.loading) return (
    <div className="overview-skeleton-rows" role="status" aria-label="جارٍ تحميل البيانات">
      <span className="overview-skeleton" />
      <span className="overview-skeleton" />
    </div>
  );
  if (!state.error) return null;
  return (
    <div className="notice" role="alert">
      {state.error} <button className="text-button" onClick={state.reload}>إعادة المحاولة</button>
    </div>
  );
}
