import { Badge, Icon } from "../components/UI";
import { googleMapsLink } from "../locationLink";
import type { ReportLocation } from "../reportLocation";
import type { BusinessPin } from "./useBusinessPins";

type Props = {
  name: string;
  point: ReportLocation;
  registered: BusinessPin | undefined;
  // A registered company with the same name very close to this place.
  sameName: BusinessPin | undefined;
  canAdd: boolean;
  // The add form for this place is already open beside the map.
  adding: boolean;
  busy: boolean;
  onView: (pin: BusinessPin) => void;
  onAdd: () => void;
  onClose: () => void;
};

export default function BusinessPopup({ name, point, registered, sameName, canAdd, adding, busy, onView, onAdd, onClose }: Props) {
  const showAdd = !registered && canAdd && !adding;
  const showNotAllowed = !registered && !sameName && !canAdd;

  return (
    <div className="map-popup-body" dir="rtl">
      <strong>{registered?.name || name || "نقطة على الخريطة"}</strong>
      {registered ? (
        <div className="map-popup-line">
          <small>الرقم الضريبي <bdi>{registered.id}</bdi></small>
          {registered.status && <Badge>{registered.status}</Badge>}
        </div>
      ) : (
        <small><bdi dir="ltr">{point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}</bdi></small>
      )}

      {registered && (
        <button type="button" className="primary" disabled={busy} onClick={() => onView(registered)}>
          <Icon name="eye" size={18} /> عرض التفاصيل
        </button>
      )}
      {sameName && (
        <>
          <small>توجد شركة مسجلة بنفس الاسم قريبة من هنا، برقم <bdi>{sameName.id}</bdi>.</small>
          <button type="button" disabled={busy} onClick={() => onView(sameName)}>
            <Icon name="eye" size={18} /> عرض الشركة المسجلة
          </button>
        </>
      )}
      {showAdd && (
        <button type="button" className="primary" disabled={busy} onClick={onAdd}>
          <Icon name="plus" size={18} /> {name ? "إضافة هذا النشاط" : "إضافة شركة هنا"}
        </button>
      )}
      {showNotAllowed && <small>غير مسجلة. إضافة الشركات متاحة للأدمن.</small>}

      <a className="text-button" href={googleMapsLink(point)} target="_blank" rel="noreferrer">فتح في Google Maps</a>
      <button type="button" className="icon-button" aria-label="إغلاق" onClick={onClose}>×</button>
    </div>
  );
}
