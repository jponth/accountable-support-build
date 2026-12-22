import { Route, Routes } from "react-router";
import { Layout } from "./layout/Layout";
import { NotFoundPage } from "./layout/NotFoundPage";
import { TicketsPage } from "./tickets/TicketsPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TicketsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
