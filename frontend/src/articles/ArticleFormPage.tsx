import type { InputEvent, SubmitEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { type Article, useArticles, useSaveArticle } from "../api/articles";
import { Button } from "../components/Button";
import { Field, TextArea, TextInput } from "../components/Field";
import { usePageTitle } from "../lib/usePageTitle";
import styles from "./ArticleFormPage.module.css";
import { ArticleLoader } from "./ArticleLoader";
import { byCategory } from "./categories";

export function NewArticlePage() {
  usePageTitle("New article");
  return (
    <>
      <h1 className={styles.heading}>New article</h1>
      <ArticleForm />
    </>
  );
}

export function EditArticlePage() {
  usePageTitle("Edit article");
  const { id = "" } = useParams();
  return (
    <>
      <h1 className={styles.heading}>Edit article</h1>
      <ArticleLoader id={id}>
        {(article) => <ArticleForm key={article.id} article={article} />}
      </ArticleLoader>
    </>
  );
}

function ArticleForm({ article }: { article?: Article }) {
  const navigate = useNavigate();
  const { data: articles = [] } = useArticles();
  const save = useSaveArticle(article?.id);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name)).trim();
    save.mutate(
      { title: text("title"), category: text("category"), body: text("body") },
      { onSuccess: ({ id }) => void navigate(`/articles/${id}`, { replace: true }) },
    );
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <Field label="Title">
        {/* The pattern asks for something other than spaces. */}
        <TextInput
          name="title"
          required
          maxLength={200}
          pattern=".*\S.*"
          autoComplete="off"
          autoFocus
          defaultValue={article?.title}
        />
      </Field>
      <Field label="Category">
        <TextInput
          name="category"
          required
          maxLength={60}
          pattern=".*\S.*"
          autoComplete="off"
          list="categories"
          placeholder="Choose a category or type a new one"
          defaultValue={article?.category}
        />
      </Field>
      <datalist id="categories">
        {byCategory(articles).map(([name]) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <Field label="Article">
        <TextArea
          name="body"
          required
          rows={18}
          maxLength={50000}
          defaultValue={article?.body}
          onInput={refuseOnlySpaces}
        />
      </Field>
      {save.isError && (
        <p className={styles.error} role="alert">
          The article wasn't saved. Check that Support is still running, then try again.
        </p>
      )}
      <div className={styles.actions}>
        <Button onClick={() => void navigate(article ? `/articles/${article.id}` : "/articles")}>
          Cancel
        </Button>
        <Button look="primary" type="submit" disabled={save.isPending}>
          {article ? "Save changes" : "Add article"}
        </Button>
      </div>
    </form>
  );
}

/** Does for a text area what the pattern does for the inputs. */
function refuseOnlySpaces({ currentTarget }: InputEvent<HTMLTextAreaElement>) {
  const isOnlySpaces = currentTarget.value !== "" && currentTarget.value.trim() === "";
  currentTarget.setCustomValidity(isOnlySpaces ? "Please fill in this field." : "");
}
