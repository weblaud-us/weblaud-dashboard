import { SHOWCASE_IMAGE_MAX_BYTES } from "./showcase-images";

/** Stores one image and resolves to its public URL. */
export type UploadShowcaseImage = (file: File) => Promise<string>;

/** A problem with the submitted form itself, shown to the admin as-is. */
export class ShowcaseFormError extends Error {}

function chosenFile(form: FormData, name: string): File | null {
  const value = form.get(name);
  return value instanceof File && value.size > 0 ? value : null;
}

/**
 * Builds the showcase API body from the editor form. A newly chosen logo or
 * screenshot is uploaded through `upload` and its URL saved; otherwise the
 * saved URL from the hidden field is kept (empty when "Remove" was ticked).
 */
export async function readShowcaseForm(form: FormData, upload: UploadShowcaseImage) {
  const field = (name: string) => String(form.get(name) ?? "");

  const image = async (savedName: string, fileName: string) => {
    const file = chosenFile(form, fileName);
    if (!file) return field(savedName);
    if (file.size > SHOWCASE_IMAGE_MAX_BYTES) {
      throw new ShowcaseFormError(`“${file.name}” is larger than 2 MB.`);
    }
    return upload(file);
  };

  const projects = [];
  for (const project of form.getAll("project").map(String)) {
    projects.push({
      name: field(`project-name-${project}`),
      summary: field(`project-summary-${project}`),
      contribution: field(`project-contribution-${project}`),
      image: await image(`project-image-${project}`, `project-image-file-${project}`),
      imageAlt: field(`project-image-alt-${project}`),
      highlights: form
        .getAll(`project-highlight-${project}`)
        .map((value) => String(value).trim())
        .filter(Boolean),
      links: form.getAll(`link-${project}`).map((link) => ({
        label: field(`link-label-${link}`),
        url: field(`link-url-${link}`),
      })),
    });
  }

  return {
    name: field("name"),
    logo: await image("logo", "logo-file"),
    quote: {
      text: field("quote-text"),
      author: field("quote-author"),
      role: field("quote-role"),
    },
    projects,
  };
}
