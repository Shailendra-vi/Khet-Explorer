import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, Info } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

export function Toast() {
  const toast = useAppStore((s) => s.toast);
  const clearToast = useAppStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 4200);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  const Icon = toast?.tone === "warn" ? CircleAlert : Info;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[72px] z-[55] flex justify-center px-3">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="glass pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm text-white"
          >
            <Icon className={toast.tone === "warn" ? "h-4 w-4 text-sun-400" : "h-4 w-4 text-teal-glow"} />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
