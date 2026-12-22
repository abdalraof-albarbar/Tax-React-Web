type Props = {
  loading: boolean;
  error: string;
  onRetry?: () => void;
};

// Says that the map is loading, or why it did not load, with a button to try again.
export default function MapMessage({ loading, error, onRetry }: Props) {
  if (error) {
    return (
      <div className="map-message" role="alert">
        <p>{error}</p>
        {onRetry && <button type="button" onClick={onRetry}>إعادة تحميل الخريطة</button>}
      </div>
    );
  }
  if (loading) return <p className="map-message" role="status">جارٍ تحميل الخريطة…</p>;
  return null;
}
