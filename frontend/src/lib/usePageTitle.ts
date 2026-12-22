import { useEffect } from "react";

/** Sets the browser tab's title while a page is open. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Accountable Support`;
  }, [title]);
}
