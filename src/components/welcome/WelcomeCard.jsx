import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Compass, Orbit, Ruler, Sprout, X } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { useAppStore } from "@/store/useAppStore";
import { useMapView } from "@/map/MapContext";
import { goToRegion } from "@/map/actions";
import { REGIONS } from "@/config/regions";
import { LogoMark } from "@/components/ui/Logo";
import { APP, COPYRIGHT } from "@/config/app";
import { LanguageMenu } from "@/components/layout/LanguageMenu";

const container = {
  hidden: { opacity: 0, x: -28, scale: 0.97 },
  show: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 260, damping: 28, staggerChildren: 0.05, delayChildren: 0.15 },
  },
  exit: { opacity: 0, x: -20, scale: 0.98, transition: { duration: 0.22 } },
};
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } } };

const FACTS = [
  { icon: Orbit, key: "revisit" },
  { icon: Sprout, key: "detail" },
  { icon: Ruler, key: "bands" },
];

export function WelcomeCard() {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.welcomeOpen);
  const close = useAppStore((s) => s.closeWelcome);
  const startTour = useAppStore((s) => s.startTour);
  const view = useMapView();

  const pickRegion = (id) => {
    close();
    goToRegion(view, id);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          key="welcome"
          variants={container}
          initial="hidden"
          animate="show"
          exit="exit"
          aria-label={t("welcome.aria")}
          className="glass absolute left-3 right-3 top-[76px] z-40 max-h-[calc(100dvh-180px)] overflow-y-auto rounded-[22px] p-6 scrollbar-thin md:left-[76px] md:right-auto md:w-[420px]"
        >
          {/* gradient edge */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-leaf-300/70 to-transparent" />
          <div className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-leaf-400/15 blur-3xl" />

          <button
            onClick={close}
            aria-label={t("welcome.close")}
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-white/50 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
          >
            <X className="h-4 w-4" />
          </button>

          <motion.div variants={item} className="mb-4 flex items-center gap-2.5 pr-10">
            <LogoMark className="h-9 w-9" />
            <span className="rounded-full bg-leaf-400/10 px-2.5 py-1 text-[11px] font-semibold text-leaf-300 ring-1 ring-leaf-300/20">
              {t("welcome.badge")}
            </span>
            <LanguageMenu className="ml-auto" />
          </motion.div>

          <motion.h1 variants={item} className="text-[26px] font-semibold leading-[1.15] tracking-tight text-white">
            <Trans i18nKey="welcome.title" components={{ hl: <span className="text-gradient" /> }} />
          </motion.h1>
          <motion.p variants={item} className="mt-3 text-sm leading-relaxed text-white/60">
            {t("welcome.intro")}
          </motion.p>

          <motion.dl variants={item} className="mt-5 grid grid-cols-3 gap-2">
            {FACTS.map(({ icon: Icon, key }) => (
              <div key={key} className="rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/5">
                <Icon className="mb-1.5 h-3.5 w-3.5 text-teal-glow" />
                <dd className="text-[13px] font-semibold text-white">{t(`welcome.facts.${key}.value`)}</dd>
                <dt className="text-[10px] uppercase tracking-wider text-white/40">{t(`welcome.facts.${key}.label`)}</dt>
              </div>
            ))}
          </motion.dl>

          <motion.p variants={item} className="mb-2.5 mt-6 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/45">
            {t("welcome.flyTo")}
          </motion.p>
          <motion.div variants={item} className="grid gap-1.5">
            {REGIONS.map((r) => (
              <button
                key={r.id}
                onClick={() => pickRegion(r.id)}
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none ring-1 ring-white/[0.06] transition hover:bg-white/[0.06] hover:ring-leaf-300/30 focus-visible:ring-2 focus-visible:ring-teal-glow"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-lg transition group-hover:scale-110">
                  {r.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-white">{r.name}</span>
                  <span className="block truncate text-[11px] text-white/45">
                    {r.state} · {r.crop}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 -translate-x-1 text-white/30 opacity-0 transition group-hover:translate-x-0 group-hover:text-leaf-300 group-hover:opacity-100" />
              </button>
            ))}
          </motion.div>

          <motion.div variants={item} className="mt-6 flex gap-2">
            <button
              onClick={close}
              className="flex-1 rounded-xl bg-gradient-to-r from-leaf-300 to-teal-glow px-4 py-2.5 text-sm font-semibold text-ink-950 shadow-glow outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98]"
            >
              {t("welcome.start")}
            </button>
            <button
              onClick={startTour}
              className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white/80 ring-1 ring-white/15 outline-none transition hover:bg-white/[0.07] hover:text-white focus-visible:ring-2 focus-visible:ring-teal-glow"
            >
              <Compass className="h-4 w-4" /> {t("topbar.tour")}
            </button>
          </motion.div>

          <motion.p variants={item} className="mt-5 border-t border-white/[0.06] pt-3 text-[10px] leading-relaxed text-white/35">
            <span className="text-white/55">{COPYRIGHT}</span> {t("legal.disclaimer", { year: APP.year })}
          </motion.p>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
