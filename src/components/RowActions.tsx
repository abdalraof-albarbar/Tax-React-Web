import { Icon } from "./UI";

type Props = {
  label: string;
  onView: () => void;
  onReview?: () => void;
  onAssign?: () => void;
  onEdit?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
};

// The buttons at the end of a record.
// A button without a handler is not shown, so the page decides what the user may do.
export default function RowActions({ label, onView, onReview, onAssign, onEdit, onCancel, onDelete }: Props) {
  return (
    <div className="row-actions">
      <button className="icon-button" aria-label={`تفاصيل ${label}`} title="التفاصيل" onClick={onView}>
        <Icon name="eye" size={18} />
      </button>

      {onReview && (
        <button className="icon-button" aria-label={`مراجعة ${label}`} title="مراجعة المحضر" onClick={onReview}>
          <Icon name="tasks" size={18} />
        </button>
      )}

      {onAssign && (
        <button className="icon-button" aria-label={`تعيين مفتش لـ${label}`} title="تعيين مفتش" onClick={onAssign}>
          <Icon name="inspectors" size={18} />
        </button>
      )}

      {onEdit && (
        <button className="icon-button" aria-label={`تعديل ${label}`} title="تعديل" onClick={onEdit}>
          <Icon name="edit" size={18} />
        </button>
      )}

      {onCancel && (
        <button className="icon-button" aria-label={`إلغاء ${label}`} title="إلغاء الزيارة" onClick={onCancel}>
          <Icon name="cancel" size={18} />
        </button>
      )}

      {onDelete && (
        <button className="icon-button danger" aria-label={`حذف ${label}`} title="حذف" onClick={onDelete}>
          <Icon name="trash" size={18} />
        </button>
      )}
    </div>
  );
}
