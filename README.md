# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need two things installed first:

- [Node.js](https://nodejs.org) 24 or later
- [uv](https://docs.astral.sh/uv/getting-started/installation/), which fetches the right Python for you

Then, in this folder, run:

```
npm run dev
```

The first run takes a minute or two while it fetches what it needs. When it says Accountable Support is ready, open http://localhost:5180. Press Ctrl+C to stop.

### What it does so far

- **Tickets**, the landing page, lists every ticket. Search subjects and customers, filter by status, priority, organization and assignee, and click a column heading to sort. The page's address remembers your view. Solved tickets show the customer's rating and comment.
- **SLA targets** show the time left for the first reply and for solving each ticket, by its priority, in the list and on the ticket. A ticket in the last fifth of its time is marked, and one past a target is flagged as breached. **Breached** in the filters lists only those.
- **New ticket** adds a ticket on behalf of a customer who emailed or phoned.
- **A ticket's own page** opens when you click it in the list. It shows the conversation, oldest first, with internal notes and every change of status, priority or assignee. From here you can reply, add a note, record the customer's answer, and change the status, priority or assignee. Replies and notes are written as the ticket's assignee, so an unassigned ticket needs one first. **Help articles** searches the knowledge base and links the articles that help.
- **Knowledge base** lists the help articles by category. Search titles, categories and text, open an article to read it and see the tickets linked to it, and write new articles or edit the ones there.
- **Dashboard** charts the past 14 weeks: tickets raised and solved each week, the median time to first reply and to solve by priority, tickets past a target, and the satisfaction score. Every chart can be shown as a table.
- **Satisfaction page** is where a customer rates a solved ticket from 1 to 5 and can leave a comment. No email is sent, so open it from the link on a solved ticket's own page, or the **Rating page** link in the list beside one that has no rating yet. The rating and comment then show on the ticket and in the list.

It starts with sample data: about 150 tickets from the past three months, with conversations, ratings on most of the solved ones, and help articles linked to some of them. Everything is kept in `data/support.db`, so your changes are still there after a restart.

### Other commands

- `npm run seed` replaces everything with fresh sample data, after asking
- `npm test` runs all the tests. The end-to-end ones need Google Chrome.
- `npm run check:quick` runs the type checks and the unit tests, without the end-to-end tests
