import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Camera, Check, Copy, Download, Link2, Loader2, X } from "lucide-react";
import { useMapView } from "@/map/MapContext";
import { writeUrlNow } from "@/map/useUrlState";
import { captureMap } from "@/lib/screenshot";
import { Tooltip } from "@/components/ui/Tooltip";
import { useAppStore } from "@/store/useAppStore";

const iconBtn =
  "grid h-9 w-9 place-items-center rounded-xl text-white/70 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow disabled:opacity-40";
const actionBtn =
  "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-teal-glow";

/** Top-bar buttons: copy a link to this exact view, and take a captioned screenshot. */
export function ShareActions() {
  const view = useMapView();
  const showToast = useAppStore((s) => s.showToast);
  const [shot, setShot] = useState(null); // null | { status: "busy" } | { status: "done", url, blob, filename } | { status: "error" }
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    writeUrlNow(view);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      showToast("Link copied. It opens this exact view: place, imagery, dates and tool.");
    } catch {
      showToast("Couldn't reach the clipboard. Copy the link from the address bar instead.", "warn");
    }
  };

  const capture = async () => {
    setShot({ status: "busy" });
    try {
      setShot({ status: "done", ...(await captureMap(view)) });
    } catch (err) {
      console.warn("Screenshot failed", err);
      setShot({ status: "error" });
    }
  };

  const close = () => {
    if (shot?.url) URL.revokeObjectURL(shot.url);
    setShot(null);
  };

  return (
    <>
      <Tooltip label={copied ? "Copied" : "Copy link to this view"} side="bottom">
        <button onClick={copyLink} disabled={!view} aria-label="Copy link to this view" className={iconBtn}>
          {copied ? <Check className="h-[18px] w-[18px] text-leaf-300" /> : <Link2 className="h-[18px] w-[18px]" />}
        </button>
      </Tooltip>
      <Tooltip label="Screenshot" side="bottom">
        <button onClick={capture} disabled={!view || shot?.status === "busy"} aria-label="Take a screenshot" className={iconBtn}>
          {shot?.status === "busy" ? <Loader2 className="h-[18px] w-[18px] animate-spin text-teal-glow" /> : <Camera className="h-[18px] w-[18px]" />}
        </button>
      </Tooltip>
      {createPortal(<ScreenshotDialog shot={shot} onClose={close} />, document.body)}
    </>
  );
}

function ScreenshotDialog({ shot, onClose }) {
  const showToast = useAppStore((s) => s.showToast);
  const open = shot && shot.status !== "busy";
  const canCopy = typeof window.ClipboardItem === "function" && !!navigator.clipboard?.write;

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const download = () => {
    const a = document.createElement("a");
    a.href = shot.url;
    a.download = shot.filename;
    a.click();
  };

  const copyImage = async () => {
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ "image/png": shot.blob })]);
      showToast("Screenshot copied. Paste it into a chat or document.");
    } catch {
      showToast("Couldn't copy the image. Use Download instead.", "warn");
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot preview"
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="glass w-[min(960px,100%)] rounded-[22px] p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-white">
                <Camera className="h-4 w-4 text-teal-glow" /> Screenshot
              </h2>
              <button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-white/55 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow">
                <X className="h-4 w-4" />
              </button>
            </div>

            {shot.status === "error" ? (
              <p className="py-10 text-center text-sm text-red-200">Couldn't capture the map. Wait for the imagery to finish loading, then try again.</p>
            ) : (
              <>
                <img src={shot.url} alt="Screenshot of the current map view" className="max-h-[65vh] w-full rounded-xl object-contain ring-1 ring-white/10" />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="truncate font-mono text-[11px] text-white/40">{shot.filename}</p>
                  <div className="flex gap-2">
                    {canCopy && (
                      <button onClick={copyImage} className={`${actionBtn} text-white/80 ring-1 ring-white/15 hover:bg-white/10 hover:text-white`}>
                        <Copy className="h-4 w-4" /> Copy image
                      </button>
                    )}
                    <button onClick={download} className={`${actionBtn} bg-leaf-300 font-semibold text-ink-950 hover:brightness-110`}>
                      <Download className="h-4 w-4" /> Download PNG
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
