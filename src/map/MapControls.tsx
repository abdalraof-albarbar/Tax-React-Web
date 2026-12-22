import { Icon } from "../components/UI";
import type { MapReady } from "./useMapboxMap";

type Props = {
  map: MapReady["map"] | undefined;
  onShowAll?: () => void;
  onLocate?: () => void;
  locating?: boolean;
};

// The buttons at the corner of every map.
export default function MapControls({ map, onShowAll, onLocate, locating }: Props) {
  const waiting = !map;
  return (
    <div className="map-controls" data-map-cover role="group" aria-label="أدوات الخريطة">
      <button type="button" disabled={waiting} aria-label="تكبير" title="تكبير" onClick={() => map?.zoomIn()}>
        <Icon name="plus" />
      </button>
      <button type="button" disabled={waiting} aria-label="تصغير" title="تصغير" onClick={() => map?.zoomOut()}>
        <Icon name="minus" />
      </button>
      {onShowAll && (
        <button type="button" disabled={waiting} aria-label="عرض كل المواقع" title="عرض كل المواقع" onClick={onShowAll}>
          <Icon name="expand" />
        </button>
      )}
      {onLocate && (
        <button type="button" disabled={waiting || locating} aria-label="موقعي الحالي" title="موقعي الحالي" onClick={onLocate}>
          <Icon name="locate" />
        </button>
      )}
    </div>
  );
}
