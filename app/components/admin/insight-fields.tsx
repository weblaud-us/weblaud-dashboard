import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import type { Insight, InsightContentSection, InsightImage } from "~/lib/types";

function parseImage(value: (field: keyof InsightImage) => string): InsightImage | null {
  const url = value("url");
  if (!url) return null;
  return {
    url,
    alt: value("alt"),
    caption: value("caption") || undefined,
    width: Number(value("width")),
    height: Number(value("height")),
  };
}

export function parseInsightSearch(form: FormData) {
  const text = (field: string) => String(form.get(field) ?? "").trim();
  return {
    seoTitle: text("seoTitle"),
    seoDescription: text("seoDescription"),
    relatedProduct: text("relatedProduct") || null,
    coverImage: parseImage((field) => text(`coverImage.${field}`)),
  };
}

export function parseInsightSections(form: FormData): InsightContentSection[] {
  const values = (field: string) => form.getAll(`content.${field}`).map((value) => String(value).trim());
  const texts = values("text");
  const urls = values("image.url");
  const alts = values("image.alt");
  const captions = values("image.caption");
  const widths = values("image.width");
  const heights = values("image.height");
  return values("heading").flatMap((heading, index) => {
    const text = texts[index] ?? "";
    const image = parseImage((field) => ({
      url: urls[index],
      alt: alts[index],
      caption: captions[index],
      width: widths[index],
      height: heights[index],
    })[field] ?? "");
    return heading || text || image ? [{ heading, text, ...(image ? { image } : {}) }] : [];
  });
}

export function InsightImageFields({ prefix, id, image }: {
  prefix: string;
  id: string;
  image?: InsightImage | null;
}) {
  return (
    <fieldset className="grid gap-3 rounded-lg border border-white/10 p-3 sm:grid-cols-2">
      <legend className="px-1 text-sm font-medium">{id === "cover" ? "Cover image" : "Section image"}</legend>
      {([
        ["url", "Image URL"],
        ["alt", "Alt text"],
        ["caption", "Caption"],
        ["width", "Width (px)"],
        ["height", "Height (px)"],
      ] as const).map(([field, label]) => {
        const numeric = field === "width" || field === "height";
        return (
          <div key={field} className={field === "url" || field === "alt" || field === "caption" ? "space-y-1 sm:col-span-2" : "space-y-1"}>
            <Label htmlFor={`${id}-${field}`}>{label}</Label>
            <Input
              id={`${id}-${field}`}
              name={`${prefix}.${field}`}
              type={numeric ? "number" : "text"}
              min={numeric ? 1 : undefined}
              defaultValue={image?.[field]}
            />
          </div>
        );
      })}
    </fieldset>
  );
}

export function InsightSearchFields({ insight }: { insight?: Insight }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Search and product details</CardTitle></CardHeader>
      <CardContent className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="seoTitle">Search title</Label>
            <Input id="seoTitle" name="seoTitle" maxLength={100} defaultValue={insight?.seoTitle} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="seoDescription">Search description</Label>
            <Input id="seoDescription" name="seoDescription" maxLength={250} defaultValue={insight?.seoDescription} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="relatedProduct">Related product</Label>
            <Select id="relatedProduct" name="relatedProduct" defaultValue={insight?.relatedProduct ?? ""}>
              <option value="">None</option>
              <option value="laudline">LaudLine</option>
              <option value="laudeai">LaudeAI</option>
            </Select>
          </div>
        </div>
        <InsightImageFields prefix="coverImage" id="cover" image={insight?.coverImage} />
      </CardContent>
    </Card>
  );
}
