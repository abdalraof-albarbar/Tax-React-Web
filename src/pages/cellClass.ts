import type { ColumnDefinition, ResourceName } from "../resources";

// On a phone each record is a card: the name is its title and the status stands beside it.
// Long text may wrap.
export function cellClass(resource: ResourceName, column: ColumnDefinition) {
  const isVisitedBusiness = resource === "visits" && column.name === "tax_number";
  if (column.name === "name" || isVisitedBusiness) return "cell-text cell-lead";
  if (column.name === "status") return "cell-status";
  if (column.reference) return "cell-text";
  return undefined;
}
