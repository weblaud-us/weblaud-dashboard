import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useFetcher } from "react-router";
import { ImagePlus, Link2, Plus, Trash2, X } from "lucide-react";
import type { action } from "~/routes/admin/client-showcase";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import {
  fitImageForUpload,
  SHOWCASE_IMAGE_ACCEPT,
  SHOWCASE_IMAGE_MAX_BYTES,
  SHOWCASE_IMAGE_TYPES,
} from "~/lib/showcase-images";
import { cn } from "~/lib/utils";

interface ShowcaseLink {
  label: string;
  url: string;
}

interface ShowcaseProject {
  name: string;
  summary: string;
  contribution: string;
  image?: string;
  imageAlt?: string;
  highlights?: string[];
  links: ShowcaseLink[];
}

interface ShowcaseQuote {
  text: string;
  author: string;
  role: string;
}

export interface ShowcaseClient {
  _id: string;
  name: string;
  logo?: string;
  quote?: ShowcaseQuote;
  published: boolean;
  projects: ShowcaseProject[];
}

interface LinkRow extends ShowcaseLink {
  key: string;
}

interface ProjectRow extends ShowcaseProject {
  key: string;
  links: LinkRow[];
}

const HIGHLIGHT_SLOTS = 3;
const hintClass = "text-xs leading-relaxed text-muted-foreground";

function Optional() {
  return <span className="ml-1.5 text-xs font-normal text-muted-foreground">Optional</span>;
}

function Section({ title, description, action, children }: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {description && <p className="mt-0.5 text-sm text-ink-secondary">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * A click-or-drop image tile. The saved URL rides in a hidden field; a new
 * file is scaled down in the browser when large and uploaded by the route
 * action on save. "Remove" clears the saved URL on save, and Undo restores it.
 */
function ImageField({ id, label, hint, savedUrl, valueName, fileName, maxSide, shape }: {
  id: string;
  label: string;
  hint: string;
  savedUrl?: string;
  valueName: string;
  fileName: string;
  maxSide: number;
  shape: "logo" | "screenshot";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function clearSelection() {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
  }

  async function takeFile(chosen: File | undefined) {
    const input = inputRef.current;
    setError(null);
    setPreview(null);
    if (!chosen || !input) return;

    if (!SHOWCASE_IMAGE_TYPES.includes(chosen.type)) {
      input.value = "";
      setError("Use a PNG, JPG or WebP image.");
      return;
    }

    setPreparing(true);
    const file = await fitImageForUpload(chosen, maxSide).finally(() => setPreparing(false));
    try {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
    } catch {
      // Older browsers can't replace the selection; a picked original goes up instead.
    }

    const selected = input.files?.[0];
    if (!selected) {
      setError("This browser can't take dropped files here. Click the box to choose the image.");
      return;
    }
    if (selected.size > SHOWCASE_IMAGE_MAX_BYTES) {
      input.value = "";
      setError("This image is larger than 2 MB, even after resizing. Try a smaller one.");
      return;
    }
    setRemoved(false);
    setPreview(URL.createObjectURL(selected));
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    void takeFile(event.dataTransfer.files[0]);
  }

  const shown = preview ?? (removed ? null : savedUrl || null);
  const isLogo = shape === "logo";

  return (
    <div className={cn("space-y-2", isLogo && "w-36 shrink-0")}>
      <p className="text-sm font-medium text-foreground">
        {label}
        <Optional />
      </p>
      <input type="hidden" name={valueName} value={removed ? "" : savedUrl ?? ""} />
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "group relative flex cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted transition-colors hover:border-primary/60 has-[:focus-visible]:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30",
          isLogo ? "size-36" : "aspect-[16/10] w-full",
          shown && "border-solid border-border",
          dragging && "border-primary bg-primary/10",
        )}
      >
        <input
          ref={inputRef}
          id={id}
          name={fileName}
          type="file"
          accept={SHOWCASE_IMAGE_ACCEPT}
          className="sr-only"
          onChange={(event) => void takeFile(event.currentTarget.files?.[0])}
        />
        {shown ? (
          <>
            <img
              src={shown}
              alt=""
              className={cn("size-full", isLogo ? "bg-[#ffffff] object-contain p-3" : "object-cover object-top")}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-has-[:focus-visible]:opacity-100">
              Replace image
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1.5 px-3 text-center text-xs text-ink-secondary">
            <ImagePlus className="size-6 text-muted-foreground" aria-hidden />
            {preparing ? "Preparing…" : removed ? "Removed when you save" : "Click or drop an image"}
          </span>
        )}
        <span className="sr-only">{shown ? `Replace ${label.toLowerCase()}` : `Choose ${label.toLowerCase()}`}</span>
      </label>

      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {preview && <span className="text-success-ink">New, uploads when you save</span>}
        {preview && (
          <button type="button" onClick={clearSelection} className="font-medium text-ink-secondary hover:text-foreground">
            Undo
          </button>
        )}
        {!preview && savedUrl && !removed && (
          <button type="button" onClick={() => setRemoved(true)} className="font-medium text-ink-secondary hover:text-danger-ink">
            Remove
          </button>
        )}
        {!preview && removed && (
          <button type="button" onClick={() => setRemoved(false)} className="font-medium text-ink-secondary hover:text-foreground">
            Undo remove
          </button>
        )}
      </div>
      {error ? <p role="alert" className="text-xs text-danger-ink">{error}</p> : <p className={hintClass}>{hint}</p>}
    </div>
  );
}

function ProjectFields({ project, index, onRemove }: {
  project: ProjectRow;
  index: number;
  onRemove: () => void;
}) {
  const [links, setLinks] = useState(project.links);
  const [title, setTitle] = useState(project.name);
  const { key } = project;
  const highlights = Array.from({ length: HIGHLIGHT_SLOTS }, (_, slot) => project.highlights?.[slot] ?? "");
  const heading = title.trim() || `Project ${index + 1}`;

  return (
    <article className="min-w-0 rounded-xl border border-border bg-card shadow-surface" aria-label={heading}>
      <input type="hidden" name="project" value={key} />
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <h4 className="min-w-0 truncate text-sm font-medium text-foreground">
          <span className="text-muted-foreground">Project {index + 1}</span>
          {title.trim() && <span> · {title.trim()}</span>}
        </h4>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          className="shrink-0 text-ink-secondary hover:text-danger-ink"
        >
          <Trash2 className="size-4" aria-hidden />
          Remove project
        </Button>
      </header>

      <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`project-name-${key}`}>Project title</Label>
            <Input
              id={`project-name-${key}`}
              name={`project-name-${key}`}
              defaultValue={project.name}
              onChange={(event) => setTitle(event.currentTarget.value)}
              maxLength={160}
              placeholder="Apar’s Classroom"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`project-contribution-${key}`}>
              Our role
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">Shown first on the card</span>
            </Label>
            <Textarea
              id={`project-contribution-${key}`}
              name={`project-contribution-${key}`}
              defaultValue={project.contribution}
              maxLength={500}
              rows={3}
              className="h-auto"
              placeholder="What we built, on which platforms, since when, and whether we still run it."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`project-summary-${key}`}>About the product</Label>
            <Textarea
              id={`project-summary-${key}`}
              name={`project-summary-${key}`}
              defaultValue={project.summary}
              maxLength={500}
              rows={3}
              className="h-auto"
              placeholder="What it is and who uses it, in a sentence or two."
            />
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <ImageField
            id={`project-image-file-${key}`}
            label="Screenshot"
            hint="Wide (16:10) shot of the site or app. Large images are scaled down for you."
            savedUrl={project.image}
            valueName={`project-image-${key}`}
            fileName={`project-image-file-${key}`}
            maxSide={1600}
            shape="screenshot"
          />
          <div className="space-y-2">
            <Label htmlFor={`project-image-alt-${key}`}>Screenshot description</Label>
            <Input
              id={`project-image-alt-${key}`}
              name={`project-image-alt-${key}`}
              defaultValue={project.imageAlt}
              maxLength={200}
              placeholder="Course page on a laptop"
            />
          </div>
        </div>
      </div>

      <div className="space-y-5 border-t border-border p-4">
        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium text-foreground">
            Proof points
            <Optional />
          </legend>
          <p className={hintClass}>Up to {HIGHLIGHT_SLOTS} facts you can back up, such as store installs or ratings. 60 characters each.</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {highlights.map((highlight, slot) => (
              <Input
                key={slot}
                name={`project-highlight-${key}`}
                defaultValue={highlight}
                maxLength={60}
                aria-label={`Proof point ${slot + 1} for ${heading}`}
                placeholder={slot === 0 ? "100,000+ installs" : slot === 1 ? "4.6★ on Google Play" : ""}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-medium text-foreground">Links</legend>
          {links.length === 0 && <p className={hintClass}>Add the website or the app store page so visitors can try it.</p>}
          {links.map((link, linkIndex) => (
            <div key={link.key} className="grid items-center gap-2 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
              <input type="hidden" name={`link-${key}`} value={link.key} />
              <Input
                name={`link-label-${link.key}`}
                defaultValue={link.label}
                placeholder="Google Play"
                maxLength={80}
                aria-label={`Link ${linkIndex + 1} label`}
              />
              <Input
                name={`link-url-${link.key}`}
                defaultValue={link.url}
                type="url"
                placeholder="https://"
                maxLength={2000}
                aria-label={`Link ${linkIndex + 1} URL`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setLinks((rows) => rows.filter((row) => row.key !== link.key))}
                aria-label={`Remove link ${linkIndex + 1} from ${heading}`}
                className="justify-self-end text-ink-secondary hover:text-danger-ink"
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={links.length >= 12}
            onClick={() => setLinks((rows) => [...rows, { key: crypto.randomUUID(), label: "", url: "" }])}
          >
            <Link2 className="size-4" aria-hidden />
            Add link
          </Button>
        </fieldset>
      </div>
    </article>
  );
}

export function ClientShowcaseEditor({ client, onClose }: {
  client?: ShowcaseClient;
  onClose: () => void;
}) {
  const fetcher = useFetcher<typeof action>();
  const [projects, setProjects] = useState<ProjectRow[]>(() =>
    (client?.projects ?? []).map((project, index) => ({
      ...project,
      key: `project-${index}`,
      links: project.links.map((link, linkIndex) => ({
        ...link,
        key: `link-${index}-${linkIndex}`,
      })),
    })),
  );
  const saving = fetcher.state !== "idle";

  useEffect(() => {
    if (!saving && fetcher.data?.ok) onClose();
  }, [fetcher.data, onClose, saving]);

  function addProject() {
    setProjects((rows) => [
      ...rows,
      {
        key: crypto.randomUUID(),
        name: "",
        summary: "",
        contribution: "",
        image: "",
        imageAlt: "",
        highlights: [],
        links: [],
      },
    ]);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl"
        showCloseButton={!saving}
        onOpenAutoFocus={(event) => {
          // Start on the name, not the logo's hidden file picker.
          event.preventDefault();
          document.getElementById("showcase-client-name")?.focus();
        }}
      >
        <DialogHeader className="border-b border-border px-5 py-4 pr-12 sm:px-6">
          <DialogTitle>{client ? `Edit ${client.name}` : "Add client"}</DialogTitle>
          <DialogDescription>
            {client ? "Changes go live on /clients when you save a published entry." : "New clients are saved as drafts."}
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" encType="multipart/form-data" className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="intent" value={client ? "update" : "create"} />
          {client && <input type="hidden" name="id" value={client._id} />}

          <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-5 py-5 sm:px-6">
            <Section title="Client">
              <div className="flex flex-col gap-5 sm:flex-row">
                <ImageField
                  id="showcase-client-logo"
                  label="Logo"
                  hint="Square works best. Shown on a white tile."
                  savedUrl={client?.logo}
                  valueName="logo"
                  fileName="logo-file"
                  maxSide={400}
                  shape="logo"
                />
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="showcase-client-name">Client name</Label>
                    <Input id="showcase-client-name" name="name" defaultValue={client?.name} maxLength={160} required />
                    <p className={hintClass}>Shown above a project when it differs from the project title.</p>
                  </div>
                  {client && (
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium text-foreground">Visibility</legend>
                      <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
                        {([
                          ["draft", "Draft", "Hidden from /clients"],
                          ["published", "Published", "Shown on /clients"],
                        ] as const).map(([value, title, note]) => (
                          <label
                            key={value}
                            className="flex cursor-pointer flex-col rounded-lg border border-border px-3 py-2 transition-colors hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40"
                          >
                            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                              <input
                                type="radio"
                                name="status"
                                value={value}
                                defaultChecked={client.published === (value === "published")}
                                className="size-3.5 accent-current"
                              />
                              {title}
                            </span>
                            <span className="pl-5.5 text-xs text-muted-foreground">{note}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                </div>
              </div>
            </Section>

            <Section
              title="Projects"
              description="Each project is its own card on /clients."
              action={
                <Button type="button" variant="outline" size="sm" disabled={projects.length >= 50} onClick={addProject}>
                  <Plus className="size-4" aria-hidden />
                  Add project
                </Button>
              }
            >
              {projects.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-ink-secondary">
                  No projects yet. A client needs at least one project before it can be published.
                </p>
              ) : (
                <div className="space-y-4">
                  {projects.map((project, index) => (
                    <ProjectFields
                      key={project.key}
                      project={project}
                      index={index}
                      onRemove={() => setProjects((rows) => rows.filter((row) => row.key !== project.key))}
                    />
                  ))}
                </div>
              )}
            </Section>

            <Section
              title="Client quote"
              description="Only a real quote the client approved. It needs the person’s name to be published."
            >
              <div className="space-y-4 rounded-xl border border-border bg-card shadow-surface p-4">
                <div className="space-y-2">
                  <Label htmlFor="showcase-quote-text">
                    Quote
                    <Optional />
                  </Label>
                  <Textarea
                    id="showcase-quote-text"
                    name="quote-text"
                    defaultValue={client?.quote?.text}
                    maxLength={400}
                    rows={3}
                    className="h-auto"
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="showcase-quote-author">Name</Label>
                    <Input id="showcase-quote-author" name="quote-author" defaultValue={client?.quote?.author} maxLength={120} />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="showcase-quote-role">Role</Label>
                    <Input id="showcase-quote-role" name="quote-role" defaultValue={client?.quote?.role} maxLength={120} placeholder="Founder" />
                  </div>
                </div>
              </div>
            </Section>
          </div>

          <div className="flex flex-col gap-3 border-t border-border bg-background px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p
              role={fetcher.data?.error ? "alert" : undefined}
              className={cn("min-w-0 text-sm", fetcher.data?.error ? "text-danger-ink" : "hidden text-muted-foreground sm:block")}
            >
              {fetcher.data?.error ?? (saving ? "Uploading images and saving…" : "Nothing changes until you save.")}
            </p>
            <div className="flex shrink-0 justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving…" : client ? "Save changes" : "Save draft"}</Button>
            </div>
          </div>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}
