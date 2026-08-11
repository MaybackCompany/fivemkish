// Real Quasar Store showcase videos (official @quasarstore YouTube channel).
// Single source for every surface that proves the track record on film:
// the landing TeamPartner gallery and the Done4U QuasarShowcase section.
// Thumbnails come from i.ytimg.com; embeds only load on click.

export interface ShowcaseVideo {
  id: string;
  title: string;
}

export const QUASAR_VIDEOS: ShowcaseVideo[] = [
  { id: "RcGDoJzXfmQ", title: "Housing 5.0" },
  { id: "4-LQWOcu9mg", title: "Inventory 3.0" },
  { id: "UKckg8y9w6A", title: "Smartphone PRO" },
  { id: "lEa6gjcr7Nc", title: "Robberies Creator" },
  { id: "a7f2N_eWYfQ", title: "Licenses Creator" },
  { id: "xHA5S9BJYG4", title: "Crime Creator" },
  { id: "6T93cDMm8t4", title: "Drugs Creator" },
  { id: "lyRqj3H8KFE", title: "Multicharacter 2.0" },
  { id: "7MD-pvsQxbk", title: "Crafting Creator" },
  { id: "0MIwHDRJgSQ", title: "Vehicle Shop 2.0" },
];

/** hqdefault for the big stage poster; mqdefault for small strip thumbs. */
export const showcaseThumb = (id: string, sm = false) =>
  `https://i.ytimg.com/vi/${id}/${sm ? "mqdefault" : "hqdefault"}.jpg`;

