import { type SubmitEvent, useRef, useState } from "react";
import { type Message, type TicketDetail, useAddMessage } from "../api/tickets";
import { Button } from "../components/Button";
import { TextArea } from "../components/Field";
import styles from "./Composer.module.css";

type Kind = Message["kind"];

const kinds: { kind: Kind; label: string; action: string }[] = [
  { kind: "reply", label: "Reply", action: "Add reply" },
  { kind: "note", label: "Internal note", action: "Add note" },
  { kind: "customer", label: "Customer's answer", action: "Add answer" },
];

/** Adds a reply, an internal note or the customer's answer to the conversation. */
export function Composer({ ticket }: { ticket: TicketDetail }) {
  const [kind, setKind] = useState<Kind>("reply");
  // A draft for each kind, so that a note can't be sent as a reply by mistake.
  const [drafts, setDrafts] = useState<Record<Kind, string>>({ reply: "", note: "", customer: "" });
  const textArea = useRef<HTMLTextAreaElement>(null);
  const addMessage = useAddMessage(ticket.number);

  const { label, action } = kinds.find((option) => option.kind === kind)!;
  const needsAssignee = kind !== "customer" && ticket.assignee === null;
  const hint = needsAssignee
    ? "Choose an assignee first. Replies and notes are written in their name."
    : kind === "reply"
      ? `Written as ${ticket.assignee?.name}, to ${ticket.contact.name}.`
      : kind === "note"
        ? `Written as ${ticket.assignee?.name}. Only the team sees notes.`
        : `What ${ticket.contact.name} said by email or phone.`;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    addMessage.mutate(
      { kind, body: drafts[kind].trim() },
      {
        onSuccess: () => {
          setDrafts((current) => ({ ...current, [kind]: "" }));
          textArea.current?.focus();
        },
      },
    );
  }

  return (
    <form className={styles.composer} onSubmit={submit} aria-label="Add to the conversation">
      <div className={styles.kinds} role="group" aria-label="What to add">
        {kinds.map((option) => (
          <button
            key={option.kind}
            type="button"
            className={styles.kind}
            aria-pressed={option.kind === kind}
            disabled={addMessage.isPending}
            onClick={() => {
              setKind(option.kind);
              addMessage.reset();
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      <TextArea
        ref={textArea}
        aria-label={label}
        aria-describedby="composer-hint"
        rows={5}
        maxLength={20000}
        value={drafts[kind]}
        readOnly={addMessage.isPending}
        onChange={(event) => setDrafts({ ...drafts, [kind]: event.target.value })}
      />
      {addMessage.isError && (
        <p className={styles.error} role="alert">
          That wasn't added. Check that Support is still running, then try again.
        </p>
      )}
      <div className={styles.actions}>
        <span id="composer-hint" className={styles.hint}>
          {hint}
        </span>
        <Button
          look="primary"
          type="submit"
          disabled={needsAssignee || !drafts[kind].trim() || addMessage.isPending}
        >
          {action}
        </Button>
      </div>
    </form>
  );
}
