import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "@/i18n";
import { Tooltip } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";

/** Top-bar language picker: every language is listed in its own script. */
export function LanguageMenu({ side = "bottom", className }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = i18n.resolvedLanguage;

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (code) => {
    i18n.changeLanguage(code);
    setOpen(false);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <Tooltip label={open ? null : t("topbar.language")} side={side}>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t("topbar.language")}
          className="flex h-9 items-center gap-1.5 rounded-xl px-2 text-white/70 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
        >
          <Languages className="h-[18px] w-[18px]" />
          <span className="text-xs font-semibold uppercase">{current}</span>
        </button>
      </Tooltip>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="glass absolute right-0 top-full z-50 mt-2 w-44 origin-top-right rounded-xl p-1 shadow-panel"
          >
            {LANGUAGES.map((l) => (
              <li key={l.code}>
                <button
                  role="menuitemradio"
                  aria-checked={l.code === current}
                  lang={l.code}
                  onClick={() => choose(l.code)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none transition hover:bg-white/10 focus-visible:bg-white/10",
                    l.code === current ? "text-white" : "text-white/70",
                  )}
                >
                  <span className="flex-1">{l.native}</span>
                  {l.code !== "en" && <span className="text-[11px] text-white/40">{l.name}</span>}
                  {l.code === current && <Check className="h-4 w-4 text-leaf-300" />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
