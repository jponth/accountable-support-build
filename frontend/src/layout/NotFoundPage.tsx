import { Link } from "react-router";
import { usePageTitle } from "../lib/usePageTitle";

export function NotFoundPage() {
  usePageTitle("Page not found");
  return (
    <>
      <h1>Page not found</h1>
      <p>
        There's nothing at this address. <Link to="/">Go to the tickets</Link>
      </p>
    </>
  );
}
