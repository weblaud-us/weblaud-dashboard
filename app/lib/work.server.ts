import { data } from "react-router";
import { ApiError, apiFetch } from "./api.server";
import { callAdminApi, requireAdminUser } from "./session.server";
import { callPortalApi, requirePortalUser } from "./portal.server";
import { requestPageUrl } from "./request-url";
import { writeArea } from "./finance.server";
import { mayUseCompany, type WorkContext } from "./work";

export const baseFor = (request: Request) =>
  requestPageUrl(request).pathname.startsWith("/cpadmin") ? "/cpadmin" : "/portal";
export async function read<T>(request: Request, path: string) {
  const call = baseFor(request) === "/cpadmin" ? callAdminApi : callPortalApi;
  try {
    return await call(request, (accessToken) => apiFetch<T>(path, { accessToken }));
  } catch (e) {
    if (e instanceof ApiError) throw data({ message: e.message }, { status: e.status });
    throw e;
  }
}
const workByRequest = new WeakMap<Request, Promise<WorkContext>>();
export function context(request: Request) {
  let work = workByRequest.get(request);
  if (!work) {
    work = read<WorkContext>(request, "/work/me");
    workByRequest.set(request, work);
  }
  return work;
}
export async function workspace(request: Request, company = false) {
  const base = baseFor(request);
  const user = await (base === "/cpadmin" ? requireAdminUser : requirePortalUser)(request);
  if (!["admin", "manager", "employee"].includes(user.role) || (company && !mayUseCompany(user)))
    throw data({ message: "This workspace is restricted." }, { status: 403 });
  return { user, base };
}
export function selected(request: Request) {
  const url = requestPageUrl(request);
  const m = url.searchParams.get("month");
  if (m && !/^\d{4}-(0[1-9]|1[0-2])$/.test(m))
    throw data({ message: "Invalid month" }, { status: 400 });
  return m ? "?month=" + m : "";
}
export const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export function segment(s: string | undefined) {
  if (!s || !/^([a-f\d]{24}|\d{4}-\d\d(-\d\d)?)$/i.test(s))
    throw new Response("Invalid identifier", { status: 400 });
  return s;
}
export async function send(
  request: Request,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
) {
  const { result, headers } = await writeArea(request, method, path, body);
  return data(result, { headers });
}
