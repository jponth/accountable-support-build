import { Route, Routes } from "react-router";
import { EditArticlePage, NewArticlePage } from "./articles/ArticleFormPage";
import { ArticlePage } from "./articles/ArticlePage";
import { ArticlesPage } from "./articles/ArticlesPage";
import { Layout } from "./layout/Layout";
import { NotFoundPage } from "./layout/NotFoundPage";
import { TicketsPage } from "./tickets/TicketsPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TicketsPage />} />
        <Route path="articles" element={<ArticlesPage />} />
        <Route path="articles/new" element={<NewArticlePage />} />
        <Route path="articles/:id" element={<ArticlePage />} />
        <Route path="articles/:id/edit" element={<EditArticlePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
