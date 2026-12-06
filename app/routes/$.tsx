import { data, useLocation } from "react-router";
import type { Route } from "./+types/$";
import ErrorPage from "~/components/ui/error-page";

// Unknown /portal/* or /cpadmin/* URL (nginx sends no other path here).
// Returning `data` with a 404, rather than throwing, keeps the page's meta in
// play while still answering with a real 404.
export function loader() {
  return data(null, { status: 404 });
}

export const meta: Route.MetaFunction = () => [{ title: "Page Not Found (404)" }];

export default function NotFound() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/cpadmin");
  return (
    <ErrorPage
      code="404"
      badge="Page not found"
      title="This page took a wrong turn."
      description="The page you're looking for doesn't exist, or it may have been moved or renamed."
      primaryAction={
        isAdmin
          ? { label: "Back to Dashboard", to: "/cpadmin" }
          : { label: "Back to Portal", to: "/portal" }
      }
    />
  );
}
