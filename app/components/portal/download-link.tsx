import { useRef, useState, type ComponentProps } from "react";
import { toast } from "sonner";
import { fetchDownload } from "~/lib/download";

type Props = ComponentProps<"a"> & { href: string; filename: string };

export function DownloadLink({ filename, href, onClick, children, ...props }: Props) {
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  return (
    <a
      {...props}
      href={href}
      aria-busy={busy}
      onClick={async (event) => {
        onClick?.(event);
        // Keep native streaming over HTTPS, for modified clicks and without JS.
        if (
          event.defaultPrevented ||
          location.protocol !== "http:" ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        if (active.current) return;
        active.current = true;
        setBusy(true);
        try {
          const blob = await fetchDownload(href);
          const link = document.createElement("a");
          const url = URL.createObjectURL(blob);
          try {
            link.href = url;
            link.download = filename;
            link.click();
          } finally {
            // Give the browser time to start saving before releasing the data.
            setTimeout(() => URL.revokeObjectURL(url), 30_000);
          }
        } catch {
          toast.error("Download failed. Refresh the page and try again.");
        } finally {
          active.current = false;
          setBusy(false);
        }
      }}
    >
      {busy ? <span role="status">Downloading…</span> : children}
    </a>
  );
}
