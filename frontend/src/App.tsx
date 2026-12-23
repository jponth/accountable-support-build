import { Route, Routes } from "react-router";
import { EditArticlePage, NewArticlePage } from "./articles/ArticleFormPage";
import { ArticlePage } from "./articles/ArticlePage";
import { ArticlesPage } from "./articles/ArticlesPage";
import { DashboardPage } from "./dashboard/DashboardPage";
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
        <Route path="articles" element={<ArticlesPage />} />
        <Route path="articles/new" element={<NewArticlePage />} />
        <Route path="articles/:id" element={<ArticlePage />} />
        <Route path="articles/:id/edit" element={<EditArticlePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
