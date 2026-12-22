import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { type Ticket, useTickets } from "../api/tickets";
import { Button } from "../components/Button";
import { usePageTitle } from "../lib/usePageTitle";
import { NewTicketDialog } from "./NewTicketDialog";
import { StatusTabs } from "./StatusTabs";
import { TicketFilters } from "./TicketFilters";
import styles from "./TicketsPage.module.css";
import { TicketTable } from "./TicketTable";
import { useTicketFilters } from "./useTicketFilters";

export function TicketsPage() {
  usePageTitle("Tickets");
  const filters = useTicketFilters();
  const { search } = useLocation();
  const { data, isError, refetch } = useTickets(filters.query);
  const [isAdding, setIsAdding] = useState(false);
  const [added, setAdded] = useState<Ticket | null>(null);

  const isAddedHidden =
    added !== null &&
    filters.isFiltered &&
    data !== undefined &&
    !data.tickets.some((ticket) => ticket.number === added.number);

  return (
    <>
      <header className={styles.header}>
        <h1>Tickets</h1>
        <Button look="primary" onClick={() => setIsAdding(true)}>
          <Plus size={18} aria-hidden />
          New ticket
        </Button>
      </header>

      <div role="status">
        {added && (
          <div className={styles.added}>
            <span>
              Ticket{" "}
              <Link
                to={`/tickets/${added.number}`}
                state={{ listSearch: search }}
                className={styles.number}
              >
                #{added.number}
              </Link>{" "}
              added for{" "}
              {added.contact.name}.{isAddedHidden && " Your filters are hiding it."}
            </span>
            {isAddedHidden && (
              <button type="button" className={styles.textButton} onClick={filters.clear}>
                Clear filters
              </button>
            )}
            <button
              type="button"
              className={styles.dismiss}
              aria-label="Dismiss"
              onClick={() => setAdded(null)}
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        )}
      </div>

      <StatusTabs
        counts={data?.status_counts}
        selected={filters.values.status}
        onSelect={(status) => filters.setFilter("status", status)}
      />

      <section className={styles.panel} aria-label="Ticket list">
        <TicketFilters filters={filters} />
        {isError ? (
          <div className={styles.message}>
            <p>The tickets didn't load. Check that Support is still running, then try again.</p>
            <Button onClick={() => void refetch()}>Try again</Button>
          </div>
        ) : !data ? (
          <p className={styles.message}>Loading tickets</p>
        ) : data.tickets.length === 0 ? (
          <div className={styles.message}>
            <p>{filters.isFiltered ? "No tickets match your search and filters." : "No tickets yet."}</p>
            {filters.isFiltered && <Button onClick={filters.clear}>Clear filters</Button>}
          </div>
        ) : (
          <TicketTable
            tickets={data.tickets}
            sort={filters.sort}
            direction={filters.direction}
            onSort={filters.sortBy}
          />
        )}
      </section>

      {isAdding && (
        <NewTicketDialog
          onClose={() => setIsAdding(false)}
          onAdded={(ticket) => {
            setAdded(ticket);
            setIsAdding(false);
          }}
        />
      )}
    </>
  );
}
