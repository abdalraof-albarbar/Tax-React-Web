import type { ApiRequest } from "../api";
import { employeePhotoPath } from "../staffApi";
import { usePrivateFile } from "./usePrivateFile";

// Only for an employee who has a photo: Laravel answers 404 for one without.
export default function EmployeePhoto({ request, employeeNo, name }: {
  request: ApiRequest;
  employeeNo: string;
  name: string;
}) {
  const { file, error, retry } = usePrivateFile(request, employeePhotoPath(employeeNo));

  if (error) {
    return (
      <p className="notice" role="alert">
        تعذّر عرض صورة الموظف: {error} <button className="text-button" type="button" onClick={retry}>إعادة المحاولة</button>
      </p>
    );
  }
  if (!file) return <p role="status">جارٍ تحميل الصورة…</p>;
  return <img className="employee-photo" src={file.url} alt={`صورة ${name}`} />;
}
