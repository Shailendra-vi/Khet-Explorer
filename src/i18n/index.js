/**
 * Interface languages (react-i18next).
 *
 * English is bundled; other languages are separate JSON chunks under src/locales/, loaded on demand.
 * Missing keys fall back to English. The chosen language comes from ?lang=, then localStorage,
 * then the browser language, and is saved back to localStorage. <html lang> follows it, so the
 * matching Noto font subset is picked by the browser (see index.css).
 */
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/locales/en.json";

/** Languages offered in the picker. `intl` is the locale for numbers and dates (Latin digits). */
export const LANGUAGES = [
  { code: "en", name: "English", native: "English", intl: "en-IN" },
  { code: "hi", name: "Hindi", native: "हिन्दी", intl: "hi-IN" },
];

const STORAGE_KEY = "khet.lang";
const supported = (code) => LANGUAGES.some((l) => l.code === code);

const lazyLocales = import.meta.glob(["../locales/*.json", "!../locales/en.json"]);

function detect() {
  const fromUrl = new URLSearchParams(window.location.search).get("lang");
  if (supported(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (supported(saved)) return saved;
  } catch {
    /* storage blocked */
  }
  const browser = (navigator.languages ?? [navigator.language]).map((l) => l?.slice(0, 2));
  return browser.find(supported) ?? "en";
}

i18n
  .use({
    type: "backend",
    read(lng, _ns, callback) {
      const load = lazyLocales[`../locales/${lng}.json`];
      if (!load) return callback(null, {});
      load().then(
        (m) => callback(null, m.default),
        (err) => callback(err, null),
      );
    },
  })
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    lng: detect(),
    fallbackLng: "en",
    supportedLngs: LANGUAGES.map((l) => l.code),
    interpolation: { escapeValue: false }, // React escapes already
    react: { useSuspense: false },
    returnNull: false,
  });

function applyLanguage(lng) {
  document.documentElement.lang = lng;
  try {
    localStorage.setItem(STORAGE_KEY, lng);
  } catch {
    /* storage blocked */
  }
}
applyLanguage(i18n.language);
i18n.on("languageChanged", applyLanguage);

/** Intl locale for the current language ("en-IN", "hi-IN"…). */
export function intlLocale() {
  return LANGUAGES.find((l) => l.code === i18n.resolvedLanguage)?.intl ?? "en-IN";
}

export const t = (...args) => i18n.t(...args);
export default i18n;
