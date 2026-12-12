import { describe, expect, it, vi } from "vitest";
import { readShowcaseForm, ShowcaseFormError } from "./showcase-form";

const SAVED_LOGO = "https://res.cloudinary.com/demo/image/upload/v1/client-showcase/logo.png";
const SAVED_SHOT = "https://res.cloudinary.com/demo/image/upload/v1/client-showcase/shot.webp";

function editorForm(entries: Array<[string, string | File]>) {
  const form = new FormData();
  for (const [name, value] of entries) form.append(name, value);
  return form;
}

const baseEntries: Array<[string, string | File]> = [
  ["name", "ACS Group"],
  ["logo", SAVED_LOGO],
  ["logo-file", new File([], "")],
  ["quote-text", "They shipped on time."],
  ["quote-author", "A. Rahman"],
  ["quote-role", "Founder"],
  ["project", "p1"],
  ["project-name-p1", "Apar’s Classroom"],
  ["project-summary-p1", "A learning platform."],
  ["project-contribution-p1", "Built the Android app."],
  ["project-image-p1", SAVED_SHOT],
  ["project-image-file-p1", new File([], "")],
  ["project-image-alt-p1", "Course page on a laptop"],
  ["project-highlight-p1", "  100,000+ installs  "],
  ["project-highlight-p1", ""],
  ["project-highlight-p1", "Live classes daily"],
  ["link-p1", "l1"],
  ["link-label-l1", "Visit website"],
  ["link-url-l1", "https://aparsclassroom.com/"],
];

describe("readShowcaseForm", () => {
  it("builds the API body and keeps saved images when no new file is chosen", async () => {
    const upload = vi.fn();

    await expect(readShowcaseForm(editorForm(baseEntries), upload)).resolves.toEqual({
      name: "ACS Group",
      logo: SAVED_LOGO,
      quote: { text: "They shipped on time.", author: "A. Rahman", role: "Founder" },
      projects: [
        {
          name: "Apar’s Classroom",
          summary: "A learning platform.",
          contribution: "Built the Android app.",
          image: SAVED_SHOT,
          imageAlt: "Course page on a laptop",
          highlights: ["100,000+ installs", "Live classes daily"],
          links: [{ label: "Visit website", url: "https://aparsclassroom.com/" }],
        },
      ],
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("uploads newly chosen files and saves the returned URLs", async () => {
    const logo = new File([new Uint8Array(64)], "logo.png", { type: "image/png" });
    const shot = new File([new Uint8Array(128)], "shot.webp", { type: "image/webp" });
    const upload = vi.fn(async (file: File) => `https://cdn.example.com/${file.name}`);
    const entries = baseEntries.map(([name, value]): [string, string | File] => {
      if (name === "logo-file") return [name, logo];
      if (name === "project-image-file-p1") return [name, shot];
      return [name, value];
    });

    const body = await readShowcaseForm(editorForm(entries), upload);

    expect(upload).toHaveBeenCalledTimes(2);
    expect(body.logo).toBe("https://cdn.example.com/logo.png");
    expect(body.projects[0].image).toBe("https://cdn.example.com/shot.webp");
  });

  it("clears a removed image and refuses files over 2 MB before uploading", async () => {
    const upload = vi.fn();
    const removed = baseEntries.map(([name, value]): [string, string | File] =>
      name === "logo" ? [name, ""] : [name, value],
    );
    await expect(readShowcaseForm(editorForm(removed), upload)).resolves.toMatchObject({ logo: "" });

    const huge = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" });
    const tooBig = baseEntries.map(([name, value]): [string, string | File] =>
      name === "logo-file" ? [name, huge] : [name, value],
    );
    await expect(readShowcaseForm(editorForm(tooBig), upload)).rejects.toBeInstanceOf(ShowcaseFormError);
    expect(upload).not.toHaveBeenCalled();
  });
});
