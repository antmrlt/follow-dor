// =====================================================================
//  Les Follow d'Or : réglages du site
//  C'est le seul fichier à modifier pour changer les textes, les agences
//  et brancher Firebase. Tout le reste s'adapte automatiquement.
// =====================================================================

// 1) Firebase : colle ici la configuration de ton application web
//    (Console Firebase > Paramètres du projet > Vos applications > Config).
//    Tant que apiKey est vide, le site tourne en MODE DÉMO : les votes
//    restent sur le téléphone et ne sont partagés avec personne.
export const FIREBASE = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: ""
};

// 2) L'événement
export const AWARD = {
  name: "Les Follow d’Or",
  category: "Meilleure agence d’influence",
  open: true,                 // false = votes clos, les résultats deviennent visibles par tous
  resultsBeforeVote: false,   // true = on peut voir les résultats sans avoir voté
  shuffle: true,              // ordre des agences mélangé pour chaque visiteur (évite d'avantager la 1re)
  closedMessage: "Les votes sont clos. Merci pour ta participation !"
};

// 3) Les agences
//    - id : lettres minuscules sans espace ni accent. ATTENTION : la même
//      liste d'id doit figurer dans firestore.rules (voir le README).
//    - color : couleur de fond de la carte. Garde une couleur assez foncée
//      pour que le texte blanc reste lisible (contraste 4.5:1 minimum).
//    - logo : chemin d'une image, par ex. "assets/logos/nova.svg" (SVG ou PNG
//      sur fond transparent idéalement). null = initiale en placeholder.
//    - url : site de l'agence (https://...).
//    Contenu provisoire : remplace les textes et chiffres ci-dessous.
export const AGENCIES = [
  {
    id: "nova", name: "Nova", color: "#d6124a", logo: null,
    tag: "Lifestyle, mode et beauté",
    desc: "Nova accompagne les marques premium avec des créateurs triés sur le volet et des campagnes pensées pour Instagram et TikTok.",
    url: "https://example.com",
    stats: [["120+", "créateurs"], ["8", "pays"], ["2016", "création"]]
  },
  {
    id: "pulse", name: "Pulse", color: "#2443d6", logo: null,
    tag: "Gaming, tech et streaming",
    desc: "Pulse connecte les marques aux communautés gaming : lives Twitch, intégrations YouTube et événements esport.",
    url: "https://example.com",
    stats: [["85", "streamers"], ["40M", "vues par mois"], ["2019", "création"]]
  },
  {
    id: "orbit", name: "Orbit", color: "#b93d0a", logo: null,
    tag: "Voyage, food et expériences",
    desc: "Orbit raconte des destinations et des tables avec des créateurs qui voyagent, en vidéo courte comme en format long.",
    url: "https://example.com",
    stats: [["60", "créateurs"], ["25", "pays"], ["2017", "création"]]
  },
  {
    id: "mosaic", name: "Mosaic", color: "#0b766f", logo: null,
    tag: "Sport, santé et bien-être",
    desc: "Mosaic fait travailler athlètes, coachs et créateurs santé sur des campagnes engagées, mesurées de bout en bout.",
    url: "https://example.com",
    stats: [["150+", "talents"], ["12", "sports"], ["2015", "création"]]
  },
  {
    id: "echo", name: "Echo", color: "#6a2bd4", logo: null,
    tag: "Musique, culture et entertainment",
    desc: "Echo lance des sons et des projets culturels grâce aux artistes et créateurs qui font les tendances.",
    url: "https://example.com",
    stats: [["200+", "artistes"], ["1,2 Md", "streams"], ["2018", "création"]]
  }
];
