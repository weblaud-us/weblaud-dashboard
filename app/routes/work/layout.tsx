import {
  Outlet,
  Link,
  isRouteErrorResponse,
  useRouteError,
  type LoaderFunctionArgs,
} from "react-router";
import { workspace } from "~/lib/work.server";
import "./work.css";
export const headers = () => ({ "Cache-Control": "private, no-store" });
export const loader = async ({ request }: LoaderFunctionArgs) => {
  await workspace(request);
  return null;
};
export default function WorkLayout() {
  return (
    <div className="work">
      <Outlet />
    </div>
  );
}
export function ErrorBoundary() {
  const error = useRouteError();
  return (
    <div className="work panel">
      <h2>Unable to open this page</h2>
      <p>
        {isRouteErrorResponse(error)
          ? (error.data?.message ?? "Check your access or select a different month.")
          : "Try refreshing this page."}
      </p>
      <Link to="../">Go back</Link>
    </div>
  );
}
