import { Route, Routes } from "react-router";
import { Layout } from "./layout/Layout";
import { NotFoundPage } from "./layout/NotFoundPage";
import { SatisfactionPage } from "./satisfaction/SatisfactionPage";
import { TicketPage } from "./ticket/TicketPage";
import { TicketsPage } from "./tickets/TicketsPage";

export function App() {
  return (
    <Routes>
      {/* The customer sees this page, so it's outside the team's layout. */}
      <Route path="satisfaction/:number" element={<SatisfactionPage />} />
      <Route element={<Layout />}>
        <Route index element={<TicketsPage />} />
        <Route path="tickets/:number" element={<TicketPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
