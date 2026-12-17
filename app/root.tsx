import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useMatches,
  useRouteLoaderData,
  type ShouldRevalidateFunctionArgs,
} from "react-router";

import "@fontsource-variable/inter/index.css";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";

import type { Route } from "./+types/root";
import { COMPANY } from "./lib/constants";
import "./app.css";
import { DashboardTheme } from "./components/dashboard/theme";
import { themeBootstrap } from "./lib/dashboard-theme";
import ErrorPage from "./components/ui/error-page";

/**
 * The dashboard's root: the admin panel (/cpadmin), the client portal
 * (/portal) and the emailed-link pages (/sign, /email-preferences). Every
 * page brings its own chrome, so this is just the document. Unlike the
 * marketing site there is no smooth scrolling, page-transition animation,
 * analytics, consent banner or structured data here, and no backend call:
 * pages behind a login need none of it, and each costs every page load.
 */

export async function loader() {
  // Error monitoring (see entry.client.tsx / lib/sentry.server.ts). A DSN is
  // public by design: it only allows sending events. Unset = no SDK at all.
  const sentryDsn = process.env.SENTRY_DSN?.trim() ?? "";
  const sentryEnvironment = process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || "production";
  return { sentryDsn, sentryEnvironment };
}

/** Env values only, which change with a restart, not between page views. */
export function shouldRevalidate(_: ShouldRevalidateFunctionArgs) {
  return false;
}

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.png", type: "image/png" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

export const meta: Route.MetaFunction = () => [
  { title: `${COMPANY.name} Dashboard` },
  { name: "theme-color", content: "#000000" },
  // Nothing in this app belongs in a search index: it is all behind a login
  // or an emailed token.
  { name: "robots", content: "noindex, nofollow" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  // Undefined while an error boundary renders after the root loader failed.
  const rootData = useRouteLoaderData<typeof loader>("root");

  const dashboard = useMatches().some(
    ({ id }) => id === "routes/admin/layout" || id === "routes/portal/layout",
  );
  return (
    <html
      lang="en"
      data-dashboard={dashboard ? "" : undefined}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        {dashboard && <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />}
        <Links />
        {rootData?.sentryDsn && (
          <>
            <meta name="sentry-dsn" content={rootData.sentryDsn} />
            <meta name="sentry-environment" content={rootData.sentryEnvironment} />
          </>
        )}
      </head>
      <body className={dashboard ? "antialiased" : "dark [overflow-x:clip] antialiased"}>
        <DashboardTheme active={dashboard}>{children}</DashboardTheme>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const rootData = useRouteLoaderData<typeof loader>("root");
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith("/cpadmin");

  let code: string | undefined;
  let badge = "Something went wrong";
  let title = "Something went wrong on our end.";
  // Only claim someone was told when error monitoring is actually on.
  const notified = !!rootData?.sentryDsn;
  let description: string = notified
    ? "An unexpected error occurred while loading this page. Our team has been notified. Try again in a moment."
    : "An unexpected error occurred while loading this page. Try again in a moment — if it keeps happening, get in touch and we'll sort it out.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    code = String(error.status);

    if (error.status === 404) {
      badge = "Page not found";
      title = "This page took a wrong turn.";
      description =
        "The page you're looking for doesn't exist, or it may have been moved or renamed.";
    } else if (error.status === 401 || error.status === 403) {
      badge = "Access denied";
      title = "You don't have access to this page.";
      description =
        "This area is restricted. If you believe you should have access, please sign in with an authorised account.";
    } else if (error.status >= 500) {
      badge = "Server error";
      title = "Our server hit a snag.";
      description = notified
        ? `Something failed while we were putting this page together. Our team has been notified — please try again shortly, or email ${COMPANY.email} if it's urgent.`
        : `Something failed while we were putting this page together. Please try again shortly — if it keeps happening, email ${COMPANY.email}.`;
    } else {
      title = error.statusText || title;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    description = error.message;
    stack = error.stack;
  }

  return (
    <ErrorPage
      code={code}
      badge={badge}
      title={title}
      description={description}
      primaryAction={
        isAdminRoute
          ? { label: "Back to Dashboard", to: "/cpadmin" }
          : { label: "Back to Portal", to: "/portal" }
      }
      detail={stack}
    />
  );
}
