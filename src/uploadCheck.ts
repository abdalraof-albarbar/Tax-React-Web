export const imageTypes = ".jpg,.jpeg,.png";

const maxSize = 5 * 1024 * 1024;

// Laravel has the same limits. Checking here saves the user from uploading a file that will be refused.
// "accept" is a list of extensions, like the attribute of a file input.
export function checkUpload(file: File, accept = "") {
  if (file.size > maxSize) throw new Error("الحد الأقصى لحجم الملف 5 ميغابايت.");
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!accept.split(",").includes(extension)) throw new Error("صيغة الملف غير مدعومة.");
}
