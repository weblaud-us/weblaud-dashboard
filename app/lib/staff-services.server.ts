import { field, send, workspace } from "./work.server";
export async function staffAction(request: Request, allowed: string[]) {
  await workspace(request);
  const form = await request.formData(),
    intent = field(form, "intent");
  if (!allowed.includes(intent)) throw new Response("Invalid action", { status: 400 });
  form.delete("intent");
  return send(
    request,
    "POST",
    "/work/services/" + intent,
    intent === "publish" ? form : Object.fromEntries(form),
  );
}
