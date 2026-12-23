import { useSearchParams } from "react-router";

const filterNames = ["search", "status", "priority", "organization_id", "assignee", "breached"] as const;
export type FilterName = (typeof filterNames)[number];

export type SortColumn =
  | "number"
  | "subject"
  | "customer"
  | "priority"
  | "status"
  | "first_reply"
  | "solve"
  | "assignee"
  | "rating"
  | "created_at";
export type Direction = "asc" | "desc";

// The first click on these sorts them from the top: newest, most pressing or best rated.
const descendingFirst: SortColumn[] = ["number", "priority", "rating", "created_at"];

/**
 * The ticket list's filters and sorting, kept in the page's address so that they survive
 * a refresh. The address uses the API's own names, so it's also the query to send.
 */
export function useTicketFilters() {
  const [params, setParams] = useSearchParams();
  const sort = (params.get("sort") ?? "created_at") as SortColumn;
  const direction = (params.get("direction") ?? "desc") as Direction;

  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true });
  }

  return {
    query: params.toString(),
    values: Object.fromEntries(
      filterNames.map((name) => [name, params.get(name) ?? ""]),
    ) as Record<FilterName, string>,
    isFiltered: filterNames.some((name) => params.get(name)),
    sort,
    direction,
    setFilter: (name: FilterName, value: string) => change({ [name]: value }),
    clear: () => change(Object.fromEntries(filterNames.map((name) => [name, ""]))),
    sortBy(column: SortColumn) {
      const first = descendingFirst.includes(column) ? "desc" : "asc";
      const other = first === "asc" ? "desc" : "asc";
      change({ sort: column, direction: column === sort && direction === first ? other : first });
    },
  };
}
