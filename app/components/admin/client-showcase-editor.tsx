import { useEffect, useState, type ChangeEvent } from "react";
import { useFetcher } from "react-router";
import { Plus, X } from "lucide-react";
import type { action } from "~/routes/admin/client-showcase";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

/**
 * Keeps the saved image URL in a hidden field and adds a file picker. A new
 * file is scaled down in the browser when it is large, then uploaded by the
 * route action on save; "Remove" clears the saved URL.
 */
function ImageField({ id, label, hint, savedUrl, valueName, fileName, maxSide }: {
  id: string;
  label: string;
  hint: string;
  savedUrl?: string;
  valueName: string;
  fileName: string;
  maxSide: number;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const chosen = input.files?.[0];
    setError(null);
    setPreview(null);
    if (!chosen) return;

    if (!SHOWCASE_IMAGE_TYPES.includes(chosen.type)) {
      input.value = "";
      setError("Use a PNG, JPG or WebP image.");
      return;
    }

    const file = await fitImageForUpload(chosen, maxSide);
    if (file !== chosen) {
      try {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
      } catch {
        // Older browsers can't replace the selection; the original goes up instead.
      }
    }

    const selected = input.files?.[0] ?? chosen;
    if (selected.size > SHOWCASE_IMAGE_MAX_BYTES) {
      input.value = "";
      setError("This image is larger than 2 MB, even after resizing. Try a smaller one.");
      return;
    }
    setRemoved(false);
    setPreview(URL.createObjectURL(selected));
  }

  const shown = preview ?? (removed ? null : savedUrl || null);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <input type="hidden" name={valueName} value={removed ? "" : savedUrl ?? ""} />
      {shown && (
        <img
          src={shown}
          alt=""
          className="h-24 max-w-full rounded-md border border-white/10 bg-white object-contain p-1"
        />
      )}
      <Input id={id} name={fileName} type="file" accept={SHOWCASE_IMAGE_ACCEPT} onChange={onChange} />
      <p className="text-xs text-white/60">{hint}</p>
      {savedUrl && !preview && (
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input
            type="checkbox"
            checked={removed}
            onChange={(event) => setRemoved(event.target.checked)}
            className="size-4 accent-current"
          />
          Remove saved image
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

function ProjectFields({ project, index, onRemove }: {
  project: ProjectRow;
  index: number;
  onRemove: () => void;
}) {
  const [links, setLinks] = useState(project.links);
  const { key } = project;
  const highlights = Array.from({ length: HIGHLIGHT_SLOTS }, (_, slot) => project.highlights?.[slot] ?? "");

  return (
    <fieldset className="min-w-0 space-y-3 rounded-lg border border-white/10 p-3 sm:p-4">
      <legend className="px-1 text-sm font-medium">Project {index + 1}</legend>
      <input type="hidden" name="project" value={key} />
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor={`project-name-${key}`}>Project title</Label>
          <Input id={`project-name-${key}`} name={`project-name-${key}`} defaultValue={project.name} maxLength={160} />
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label={`Remove project ${index + 1}`}>
          <X className="size-4" />
        </Button>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`project-summary-${key}`}>Summary</Label>
        <Textarea id={`project-summary-${key}`} name={`project-summary-${key}`} defaultValue={project.summary} maxLength={500} rows={2} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`project-contribution-${key}`}>WebLaud’s contribution</Label>
        <Textarea
          id={`project-contribution-${key}`}
          name={`project-contribution-${key}`}
          defaultValue={project.contribution}
          maxLength={500}
          rows={2}
          placeholder="What we built, on which platforms, since when, and whether we still run it."
        />
        <p className="text-xs text-white/60">Shown first on the card as “Our role”. Leave empty only if you can’t say yet.</p>
      </div>

      <ImageField
        id={`project-image-file-${key}`}
        label="Screenshot (optional)"
        hint="A wide (16:10) shot of the site or app. PNG, JPG or WebP; large images are scaled down before upload."
        savedUrl={project.image}
        valueName={`project-image-${key}`}
        fileName={`project-image-file-${key}`}
        maxSide={1600}
      />
      <div className="space-y-2">
        <Label htmlFor={`project-image-alt-${key}`}>Screenshot description</Label>
        <Input
          id={`project-image-alt-${key}`}
          name={`project-image-alt-${key}`}
          defaultValue={project.imageAlt}
          maxLength={200}
          placeholder="Course page of the website on a laptop"
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Proof points (optional, up to {HIGHLIGHT_SLOTS})</legend>
        <p className="text-xs text-white/60">Only facts you can back up, such as store installs or ratings. Keep each under 60 characters.</p>
        {highlights.map((highlight, slot) => (
          <Input
            key={slot}
            name={`project-highlight-${key}`}
            defaultValue={highlight}
            maxLength={60}
            aria-label={`Proof point ${slot + 1} for project ${index + 1}`}
            placeholder={slot === 0 ? "100,000+ installs on Google Play" : undefined}
          />
        ))}
      </fieldset>

      {links.map((link, linkIndex) => (
        <div key={link.key} className="grid items-end gap-2 sm:grid-cols-[1fr_2fr_auto]">
          <input type="hidden" name={`link-${key}`} value={link.key} />
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`link-label-${link.key}`}>Link label</Label>
            <Input id={`link-label-${link.key}`} name={`link-label-${link.key}`} defaultValue={link.label} placeholder="Google Play" maxLength={80} />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`link-url-${link.key}`}>Link URL</Label>
            <Input id={`link-url-${link.key}`} name={`link-url-${link.key}`} defaultValue={link.url} type="url" placeholder="https://" maxLength={2000} />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setLinks((rows) => rows.filter((row) => row.key !== link.key))}
            aria-label={`Remove link ${linkIndex + 1} from project ${index + 1}`}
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
        onClick={() => {
          const link = { key: crypto.randomUUID(), label: "", url: "" };
          setLinks((rows) => [...rows, link]);
        }}
      >
        <Plus className="size-4" />
        Add link
      </Button>
    </fieldset>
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

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>{client ? "Edit client" : "Add client"}</DialogTitle>
          <DialogDescription>
            {client ? "Published entries are visible to anyone with the link." : "New clients are saved as drafts."}
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" encType="multipart/form-data" className="space-y-4">
          <input type="hidden" name="intent" value={client ? "update" : "create"} />
          {client && <input type="hidden" name="id" value={client._id} />}
          <div className="space-y-2">
            <Label htmlFor="showcase-client-name">Client name</Label>
            <Input id="showcase-client-name" name="name" defaultValue={client?.name} maxLength={160} required />
          </div>

          <ImageField
            id="showcase-client-logo"
            label="Logo (optional)"
            hint="PNG, JPG or WebP. Square logos work best; it sits on a white tile."
            savedUrl={client?.logo}
            valueName="logo"
            fileName="logo-file"
            maxSide={400}
          />

          {projects.map((project, index) => (
            <ProjectFields
              key={project.key}
              project={project}
              index={index}
              onRemove={() => setProjects((rows) => rows.filter((row) => row.key !== project.key))}
            />
          ))}

          <Button
            type="button"
            variant="outline"
            disabled={projects.length >= 50}
            onClick={() => {
              const project = {
                key: crypto.randomUUID(),
                name: "",
                summary: "",
                contribution: "",
                image: "",
                imageAlt: "",
                highlights: [],
                links: [],
              };
              setProjects((rows) => [...rows, project]);
            }}
          >
            <Plus className="size-4" />
            Add project
          </Button>

          <fieldset className="min-w-0 space-y-3 rounded-lg border border-white/10 p-3 sm:p-4">
            <legend className="px-1 text-sm font-medium">Client quote (optional)</legend>
            <p className="text-xs text-white/60">Only a real quote the client approved. A quote needs the person’s name before it can be published.</p>
            <div className="space-y-2">
              <Label htmlFor="showcase-quote-text">Quote</Label>
              <Textarea id="showcase-quote-text" name="quote-text" defaultValue={client?.quote?.text} maxLength={400} rows={3} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="showcase-quote-author">Name</Label>
                <Input id="showcase-quote-author" name="quote-author" defaultValue={client?.quote?.author} maxLength={120} />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="showcase-quote-role">Role</Label>
                <Input id="showcase-quote-role" name="quote-role" defaultValue={client?.quote?.role} maxLength={120} placeholder="Founder" />
              </div>
            </div>
          </fieldset>

          {client && (
            <div className="space-y-2">
              <Label htmlFor="showcase-client-status">Visibility</Label>
              <select
                id="showcase-client-status"
                name="status"
                defaultValue={client.published ? "published" : "draft"}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          )}

          {fetcher.data?.error && <p role="alert" className="text-sm text-red-400">{fetcher.data.error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving…" : client ? "Save changes" : "Save draft"}</Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}
