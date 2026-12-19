import { mayUseCompany } from "./work";
import { data } from "react-router";
import { ApiError, apiFetch, apiFetchRaw } from "./api.server";
import { callAdminApi, requireAdminUser } from "./session.server";
import { callPortalApi, requirePortalUser } from "./portal.server";
import { requestPageUrl } from "./request-url";
import type { FinanceAccess } from "./finance";
import { readEntryForm, validationMessages } from "./finance";
import type { PortalUser } from "./types";

/**
 * Finance is mounted twice, under /cpadmin/finance and /portal/finance, so
 * that admins and staff each use the sign-in they already have. These helpers
 * pick the right one from the URL.
 */
const isAdminArea = (request: Request) => requestPageUrl(request).pathname.startsWith("/cpadmin");

function call<T>(request: Request, fn: (accessToken: string) => Promise<T>): Promise<T> {
  return isAdminArea(request) ? callAdminApi(request, fn) : callPortalApi(request, fn);
}

/** The signed-in user and what they may do in Finance. */
export async function requireFinanceUser(
  request: Request,
): Promise<{ user: PortalUser; access: FinanceAccess }> {
  const user = isAdminArea(request)
    ? await requireAdminUser(request)
    : await requirePortalUser(request);
  const access = !user.isActive || !mayUseCompany(user)
    ? "none"
    : user.role === "admin" ? "edit" : "view";
  return { user, access };
}

/**
 * A read for a loader. Without access the API answers 403, and the page shows
 * the finance layout's explanation instead of a generic error.
 */
export async function readFinance<T>(request: Request, path: string): Promise<T> {
  try {
    return await call(request, (accessToken) => apiFetch<T>(`/finance${path}`, { accessToken }));
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      throw data({ message: err.message }, { status: 403 });
    }
    if (err instanceof ApiError && err.status === 404) {
      throw data({ message: path.startsWith("/reports") ? "That monthly report does not exist." : "That entry doesn't exist." }, { status: 404 });
    }
    throw err;
  }
}

/** The CSV export, streamed through as the API sends it. */
export function exportFinance(request: Request, query: string): Promise<Response> {
  return call(request, async (accessToken) => {
    const res = await apiFetchRaw(`/finance/entries/export?${query}`, { accessToken });
    if (res.status === 401) throw new ApiError(401, "Unauthorized");
    return res;
  });
}

export type WriteResult<T> = { ok: true; saved: T } | { ok: false; error: string };

/**
 * A change, for an action. Always answers with { ok } or { error }, never
 * throws for something the API refused, so a form can show the reason.
 *
 * When the access token has expired, callAdminApi/callPortalApi renew it and
 * throw a redirect to the same page carrying the new cookie. That is right for
 * a page load, but a redirect after a POST loses the form: the browser follows
 * it as a GET and the save silently never happens. So here the call is made
 * once more with the new cookie, and the cookie goes out on the answer.
 */
export function writeFinance<T = unknown>(
  request: Request,
  method: "POST" | "PATCH",
  path: string,
  body: unknown,
) {
  return writeArea<T>(request, method, "/finance" + path, body);
}
export async function writeArea<T = unknown>(
  request: Request,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body: unknown,
): Promise<{ result: WriteResult<T>; headers: HeadersInit }> {
  const send = (req: Request) =>
    call(req, (accessToken) => apiFetch<T>(path, { method, accessToken, body }));
  let cookie: string | null = null;
  let result: WriteResult<T>;
  try {
    try {
      result = { ok: true, saved: await send(request) };
    } catch (err) {
      cookie = renewedCookie(err);
      if (!cookie) throw err;
      result = { ok: true, saved: await send(withCookie(request, cookie)) };
    }
  } catch (err) {
    if (err instanceof Response) throw err; // signed out: off to the login page
    result = {
      ok: false,
      error:
        err instanceof ApiError
          ? err.status === 503
            ? "Writes are paused. Try again later."
            : errorMessage(err)
          : "Could not confirm the result. Check the current record before retrying.",
    };
  }
  return { result, headers: cookie ? { "Set-Cookie": cookie } : {} };
}

/** Adds an entry from the entry form; shared by the list and an entry's page (Duplicate). */
export function createEntry(request: Request, form: FormData) {
  const parsed = readEntryForm(form);
  if ("error" in parsed) return refused(parsed.error);
  return writeFinance<{ _id: string }>(request, "POST", "/entries", parsed.body);
}

/** An answer for a form the API was never asked about. */
export async function refused(error: string) {
  return { result: { ok: false, error } as WriteResult<never>, headers: {} as HeadersInit };
}

/** An action's answer: the result, plus the renewed cookie if there is one. */
export async function answer<T>(write: Promise<{ result: WriteResult<T>; headers: HeadersInit }>) {
  const { result, headers } = await write;
  return data(result, { headers });
}

/** The new session cookie, if `err` is the renew-and-reload redirect. */
function renewedCookie(err: unknown): string | null {
  if (!(err instanceof Response) || err.status < 300 || err.status >= 400) return null;
  const location = err.headers.get("Location") ?? "";
  if (location.endsWith("/login")) return null;
  return err.headers.get("Set-Cookie");
}

/** The same request, with one cookie replaced by its renewed value. */
function withCookie(request: Request, setCookie: string): Request {
  const pair = setCookie.split(";")[0];
  const name = pair.split("=")[0];
  const others = (request.headers.get("Cookie") ?? "")
    .split(/;\s*/)
    .filter((c) => c && !c.startsWith(`${name}=`));
  const headers = new Headers(request.headers);
  headers.set("Cookie", [...others, pair].join("; "));
  return new Request(request.url, { method: "GET", headers });
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return err.message || "You can't change anything in Finance.";
    const details = validationMessages(err.details);
    if (details.length > 0) return details.join(" ");
    return err.message || "That didn't work. Try again.";
  }
  console.error("[finance] save failed", err);
  return "Something went wrong. Nothing was saved, so try again.";
}
