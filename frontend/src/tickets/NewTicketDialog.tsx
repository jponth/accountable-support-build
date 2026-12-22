import { type SubmitEvent, useEffect, useRef } from "react";
import { useOrganizations, useTeam } from "../api/people";
import { type Priority, type Ticket, priorities, useAddTicket } from "../api/tickets";
import { Button } from "../components/Button";
import { Field, Select, TextArea, TextInput } from "../components/Field";
import styles from "./NewTicketDialog.module.css";

interface NewTicketDialogProps {
  onClose: () => void;
  onAdded: (ticket: Ticket) => void;
}

export function NewTicketDialog({ onClose, onAdded }: NewTicketDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data: organizations = [], isError: isMissingCustomers } = useOrganizations();
  const { data: team = [] } = useTeam();
  const addTicket = useAddTicket();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();
    addTicket.mutate(
      {
        contact_id: Number(form.get("contact")),
        subject: text("subject"),
        message: text("message"),
        priority: text("priority") as Priority,
        assignee_id: Number(form.get("assignee")) || null,
      },
      { onSuccess: onAdded },
    );
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="new-ticket" onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <h2 id="new-ticket">New ticket</h2>
        <Field label="Customer">
          <Select name="contact" required defaultValue="" autoFocus>
            <option value="" disabled>
              Choose who got in touch
            </option>
            {organizations.map((organization) => (
              <optgroup key={organization.id} label={organization.name}>
                {organization.contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {`${contact.name}, ${organization.name}`}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Subject">
          {/* The pattern asks for something other than spaces. */}
          <TextInput name="subject" required maxLength={200} pattern=".*\S.*" autoComplete="off" />
        </Field>
        <Field label="What the customer said">
          <TextArea
            name="message"
            required
            rows={6}
            maxLength={20000}
            onInput={({ currentTarget }) =>
              currentTarget.setCustomValidity(
                currentTarget.value && !currentTarget.value.trim() ? "Please fill in this field." : "",
              )
            }
          />
        </Field>
        <div className={styles.pair}>
          <Field label="Priority">
            <Select name="priority" defaultValue="Normal">
              {priorities.map((priority) => (
                <option key={priority}>{priority}</option>
              ))}
            </Select>
          </Field>
          <Field label="Assignee">
            <Select name="assignee" defaultValue="">
              <option value="">Unassigned</option>
              {team.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {isMissingCustomers && (
          <p className={styles.error} role="alert">
            The customers didn't load. Check that Support is still running, then try again.
          </p>
        )}
        {addTicket.isError && (
          <p className={styles.error} role="alert">
            The ticket wasn't added. Check that Support is still running, then try again.
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button look="primary" type="submit" disabled={addTicket.isPending}>
            Add ticket
          </Button>
        </div>
      </form>
    </dialog>
  );
}
