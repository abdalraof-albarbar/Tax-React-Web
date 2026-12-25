// businesses.is_active in Laravel: a closed company gets no new visits, and the visits it already has go on.
export const businessStateLabels = { yes: "مفتوح", no: "مغلق" };

export function businessStateLabel(isActive: unknown) {
  if (isActive === true) return businessStateLabels.yes;
  if (isActive === false) return businessStateLabels.no;
  return "";
}
