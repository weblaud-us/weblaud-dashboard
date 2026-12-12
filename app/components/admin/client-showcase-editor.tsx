import { useEffect, useState } from "react";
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

interface ShowcaseLink {
  label: string;
  url: string;
}

interface ShowcaseProject {
  name: string;
  summary: string;
  contribution: string;
  links: ShowcaseLink[];
}

export interface ShowcaseClient {
  _id: string;
  name: string;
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

function ProjectFields({ project, index, onRemove }: {
  project: ProjectRow;
  index: number;
  onRemove: () => void;
}) {
  const [links, setLinks] = useState(project.links);
  const { key } = project;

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
        <Label htmlFor={`project-contribution-${key}`}>WebLaud’s contribution (optional)</Label>
        <Textarea id={`project-contribution-${key}`} name={`project-contribution-${key}`} defaultValue={project.contribution} maxLength={500} rows={2} />
      </div>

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

        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="intent" value={client ? "update" : "create"} />
          {client && <input type="hidden" name="id" value={client._id} />}
          <div className="space-y-2">
            <Label htmlFor="showcase-client-name">Client name</Label>
            <Input id="showcase-client-name" name="name" defaultValue={client?.name} maxLength={160} required />
          </div>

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
              const project = { key: crypto.randomUUID(), name: "", summary: "", contribution: "", links: [] };
              setProjects((rows) => [...rows, project]);
            }}
          >
            <Plus className="size-4" />
            Add project
          </Button>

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
