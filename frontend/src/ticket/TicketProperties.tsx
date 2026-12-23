import { useState } from "react";
import { useTeam } from "../api/people";
import {
  type Priority,
  type Status,
  type TicketChanges,
  type TicketDetail,
  priorities,
  statuses,
  useChangeTicket,
} from "../api/tickets";
import { Field, Select } from "../components/Field";
import styles from "./SidePanel.module.css";

/** The status, priority and assignee, each saved as soon as it's changed. */
export function TicketProperties({ ticket }: { ticket: TicketDetail }) {
  const { data: team = [] } = useTeam();
  // Until the team has loaded, the list still needs the current assignee.
  const members = team.length > 0 || !ticket.assignee ? team : [ticket.assignee];

  return (
    <section className={styles.panel} aria-label="Details">
      <Property
        label="Status"
        ticketNumber={ticket.number}
        value={ticket.status}
        options={statuses.map((status) => ({ value: status, label: status }))}
        toChanges={(value) => ({ status: value as Status })}
      />
      <Property
        label="Priority"
        ticketNumber={ticket.number}
        value={ticket.priority}
        options={priorities.toReversed().map((priority) => ({ value: priority, label: priority }))}
        toChanges={(value) => ({ priority: value as Priority })}
      />
      <Property
        label="Assignee"
        ticketNumber={ticket.number}
        value={String(ticket.assignee?.id ?? "")}
        options={[
          { value: "", label: "Unassigned" },
          ...members.map(({ id, name }) => ({ value: String(id), label: name })),
        ]}
        toChanges={(value) => ({ assignee_id: value ? Number(value) : null })}
      />
    </section>
  );
}

interface PropertyProps {
  label: string;
  ticketNumber: number;
  value: string;
  options: { value: string; label: string }[];
  toChanges: (value: string) => TicketChanges;
}

function Property({ label, ticketNumber, value, options, toChanges }: PropertyProps) {
  const change = useChangeTicket(ticketNumber);
  const [chosen, setChosen] = useState(value);

  return (
    <div>
      <Field label={label}>
        <Select
          // Shows the new choice while it's being saved, and goes back if that fails.
          value={change.isPending ? chosen : value}
          onChange={(event) => {
            setChosen(event.target.value);
            change.mutate(toChanges(event.target.value));
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
      {change.isError && (
        <p className={styles.error} role="alert">
          The {label.toLowerCase()} wasn't changed. Check that Support is still running, then try again.
        </p>
      )}
    </div>
  );
}
