import { Flag, Search } from "lucide-react";
import { useOrganizations, useTeam } from "../api/people";
import { priorities } from "../api/tickets";
import { Button } from "../components/Button";
import { Select, TextInput } from "../components/Field";
import styles from "./TicketFilters.module.css";
import type { useTicketFilters } from "./useTicketFilters";

export function TicketFilters({ filters }: { filters: ReturnType<typeof useTicketFilters> }) {
  const { data: organizations = [] } = useOrganizations();
  const { data: team = [] } = useTeam();
  const { values, setFilter } = filters;

  return (
    <div className={styles.filters}>
      <div className={styles.search}>
        <Search size={17} aria-hidden />
        <TextInput
          type="search"
          aria-label="Search tickets"
          placeholder="Search subjects and customers"
          value={values.search}
          onChange={(event) => setFilter("search", event.target.value)}
        />
      </div>
      <Select
        aria-label="Priority"
        value={values.priority}
        onChange={(event) => setFilter("priority", event.target.value)}
      >
        <option value="">All priorities</option>
        {priorities.toReversed().map((priority) => (
          <option key={priority}>{priority}</option>
        ))}
      </Select>
      <Select
        aria-label="Organization"
        value={values.organization_id}
        onChange={(event) => setFilter("organization_id", event.target.value)}
      >
        <option value="">All organizations</option>
        {organizations.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Assignee"
        value={values.assignee}
        onChange={(event) => setFilter("assignee", event.target.value)}
      >
        <option value="">All assignees</option>
        <option value="unassigned">Unassigned</option>
        {team.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <button
        type="button"
        className={styles.breached}
        aria-pressed={values.breached === "true"}
        onClick={() => setFilter("breached", values.breached === "true" ? "" : "true")}
      >
        <Flag size={15} aria-hidden />
        Breached
      </button>
      <Button onClick={filters.clear} disabled={!filters.isFiltered}>
        Clear
      </Button>
    </div>
  );
}
