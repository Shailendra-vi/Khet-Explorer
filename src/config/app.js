/** App identity and legal text (one place, used by the welcome card and the video end card). */
const YEAR = new Date().getFullYear();

export const APP = {
  name: "Khet Explorer",
  copyrightHolder: "Shailendra-vi", // change here to update everywhere
  year: YEAR,
};

export const COPYRIGHT = `© ${YEAR} ${APP.copyrightHolder}. All rights reserved.`;

/** Short legal notice: ownership, no affiliation, required data credit, no warranty. */
export const DISCLAIMER = [
  "Independent project, not affiliated with or endorsed by ESA, the European Commission, Esri or Microsoft.",
  `Contains modified Copernicus Sentinel data 2015–${YEAR}. Basemap © Esri and its partners.`,
  'Crop-health readings are estimates, provided "as is" without warranty of any kind; do not rely on them for financial, legal, insurance or farming decisions.',
];
