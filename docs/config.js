// =====================================================================
//  Les Follow d'Or : réglages du site
//  C'est le seul fichier à modifier pour changer les textes, les nommés
//  et brancher Firebase. Tout le reste s'adapte automatiquement.
// =====================================================================

// 1) Firebase : colle ici la configuration de ton application web
//    (Console Firebase > Paramètres du projet > Vos applications > Config).
//    Tant que apiKey est vide, le site tourne en mode démo : les votes
//    restent sur le téléphone et ne sont partagés avec personne.
// (Ces valeurs sont publiques par nature : la sécurité vient des règles Firestore.)
export const FIREBASE = {
  apiKey: "AIzaSyC-fce0RlYZBky_pDubhi18BsJCkH3Q8Io",
  authDomain: "influence-3731d.firebaseapp.com",
  projectId: "influence-3731d",
  appId: "1:2428670365:web:f752fbd904dfaf2b121f74"
};

// 2) L'événement
export const AWARD = {
  name: "Les Follow d’Or",
  open: true,                 // false = votes clos, les résultats deviennent visibles par tous
  resultsBeforeVote: false,   // true = on peut voir les résultats d'une catégorie sans y avoir voté
  shuffle: true,              // ordre des nommés mélangé pour chaque visiteur (évite d'avantager le 1er)
  closedMessage: "Les votes sont clos. Merci pour ta participation !"
};

// 3) Les catégories et leurs nommés
//    - id (catégorie et nommé) : lettres minuscules, chiffres ou tirets, sans accent.
//      ATTENTION : après tout changement d'id, régénère firestore.rules
//      (voir le README, « Modifier les nommés »).
//    - color : couleur de fond de la carte. Garde une couleur assez foncée
//      pour que le texte blanc reste lisible (contraste 4.5:1 minimum).
//    - photo : chemin d'une image, par ex. "assets/sous-influence/inf-1.jpg".
//      null = initiale en placeholder. Logos : fond transparent idéalement.
//      Personnes : photo portrait (format 4:5, ~800 px de large, en .jpg),
//      affichée en plein format sur la carte et sur la fiche.
//    - face (personnes, optionnel) : petite photo carrée cadrée sur le
//      visage, pour les pastilles rondes. Sinon la photo est recadrée.
//    - focus (optionnel) : point de la photo à garder visible quand elle
//      est recadrée, par ex. "50% 25%" (horizontal, vertical).
//    - agency (influenceurs, optionnel) : agence du talent.
//    - url : site ou profil (https://...).
//    Contenu provisoire : remplace les noms, textes, chiffres et liens.
export const CATEGORIES = [
  {
    id: "agences",
    title: "Meilleure agence",
    lead: "L’agence d’influence qui a marqué l’année.",
    color: "#2443d6",
    label: "Agence",          // affiché sur les cartes : « Agence 1 sur 5 »
    plural: "agences",        // « 5 agences en lice »
    linkLabel: "Visiter le site",
    round: false,             // false = logo, true = photo ronde
    nominees: [
      { id: "sous-influence", name: "Sous Influence", color: "#d6124a", photo: null, tag: "Lifestyle, mode et beauté",
        desc: "Sous Influence accompagne les marques premium avec des créateurs triés sur le volet et des campagnes pensées pour Instagram et TikTok.",
        url: "https://example.com", stats: [["120+", "créateurs"], ["8", "pays"], ["2016", "création"]] },
      { id: "six-doigts", name: "Six Doigts", color: "#b9473f", photo: "assets/six-doigts/logo.webp", tag: "Agence de talents IA",
        desc: "Agence de talents IA basée à Bordeaux. Ses talents sont des marionnettes numériques qui vivent sur son site et attendent qu’on tire leurs fils. « Nos talents n’ont ni ego, ni jet-lag, ni bad buzz. Juste des fils, et des résultats. »",
        url: "https://six-doigts-eight.vercel.app/", stats: [["5", "talents"], ["Bordeaux", "ville"], ["100 %", "IA"]] },
      { id: "orbit", name: "Orbit", color: "#b93d0a", photo: null, tag: "Voyage, food et expériences",
        desc: "Orbit raconte des destinations et des tables avec des créateurs qui voyagent, en vidéo courte comme en format long.",
        url: "https://example.com", stats: [["60", "créateurs"], ["25", "pays"], ["2017", "création"]] },
      { id: "mosaic", name: "Mosaic", color: "#0b766f", photo: null, tag: "Sport, santé et bien-être",
        desc: "Mosaic fait travailler athlètes, coachs et créateurs santé sur des campagnes engagées, mesurées de bout en bout.",
        url: "https://example.com", stats: [["150+", "talents"], ["12", "sports"], ["2015", "création"]] },
      { id: "echo", name: "Echo", color: "#6a2bd4", photo: null, tag: "Musique, culture et entertainment",
        desc: "Echo lance des sons et des projets culturels grâce aux artistes et créateurs qui font les tendances.",
        url: "https://example.com", stats: [["200+", "artistes"], ["1,2 Md", "streams"], ["2018", "création"]] }
    ]
  },
  {
    id: "influenceurs",
    title: "Influenceur préféré",
    lead: "Le créateur ou la créatrice qui t’a le plus inspiré.",
    color: "#d6124a",
    label: "Influenceur",
    plural: "influenceurs",
    linkLabel: null,          // null = pas de bouton vers un site ou un profil
    round: true,
    nominees: [
      { id: "afkevin", name: "AFKevin", agency: "Sous Influence", color: "#c2185b",
        photo: "assets/sous-influence/inf-1.jpg", face: "assets/sous-influence/inf-1-face.jpg", focus: "46% 28%",
        tag: "Gaming et streaming",
        desc: "Il transforme chaque défaite en affaire d’État. Mauvais joueur, excellent avocat de ses propres erreurs.",
        url: "https://example.com", stats: [["1,2M", "abonnés"], ["Instagram", "réseau principal"]] },
      { id: "gerard", name: "Gérard", agency: "Six Doigts", color: "#8b1e2d",
        photo: "assets/six-doigts/gerard.webp", face: "assets/six-doigts/gerard-face.webp", focus: "57% 20%",
        tag: "Gastronomie et terroir",
        desc: "Le Sommelier des Eaux du Robinet. Ancien sommelier de palace, il note l’eau des robinets de France comme des grands crus : terroir de plomb, notes calcaires, longueur en bouche. « Un grand cru coule peut-être chez vous ! »",
        url: "https://six-doigts-eight.vercel.app/talents/gerard", stats: [["420 k", "abonnés"], ["14/20", "note moyenne au robinet"]] },
      { id: "odette", name: "Mamie Odette", agency: "Six Doigts", color: "#6b2fa0",
        photo: "assets/six-doigts/odette.webp", face: "assets/six-doigts/odette-face.webp", focus: "22% 30%",
        tag: "E-sport (3e âge !)",
        desc: "La Reine du Speedrun de Sudoku. Grilles remplies à vitesse surhumaine, en direct de son salon gaming couvert de napperons, trash-talk en patois inclus. « GG, mon petit ! »",
        url: "https://six-doigts-eight.vercel.app/talents/odette", stats: [["1,2 M", "abonnés"], ["79 ans", "dont 77 de sudoku"]] },
      { id: "leo", name: "Léo", agency: "Six Doigts", color: "#0e7490",
        photo: "assets/six-doigts/leo.webp", face: "assets/six-doigts/leo-face.webp", focus: "36% 60%",
        tag: "Sport et performance",
        desc: "Le Champion de Tout. Médaillé dans des disciplines qui n’existent pas encore, il transforme chaque défi en record, et chaque record en contenu.",
        url: "https://six-doigts-eight.vercel.app/talents/leo", stats: [["2,1 M", "abonnés"], ["47", "médailles (dont 46 en chocolat)"]] },
      { id: "mo-plafond", name: "Mo Plafond", color: "#c2410c",
        photo: "assets/influenceurs/mo-plafond.jpg", face: "assets/influenceurs/mo-plafond-face.jpg", focus: "44% 20%",
        tag: "Streetball et basket",
        desc: "Meneur de streetball de 1,30 m qui filme le basket « à hauteur de sol ». Entre moves techniques, vannes et transmission aux jeunes, il montre le basket que personne ne voit. « Le plafond, c’est dans ta tête. »",
        url: "https://example.com", stats: [["1,30 m", "meneur de jeu"], ["Bordeaux", "Bacalan"]] }
    ]
  },
  {
    id: "guests",
    title: "Influenceur guest préféré",
    lead: "Le ou la guest qui a fait le show.",
    color: "#6a2bd4",
    label: "Guest",
    plural: "guests",
    linkLabel: null,          // null = pas de bouton vers un site ou un profil
    round: true,
    nominees: [
      { id: "jade", name: "Jade", color: "#be123c", photo: null, tag: "Humour et sketchs",
        desc: "Ses sketchs du quotidien font le tour des réseaux : Jade est venue en guest pour mettre l’ambiance.",
        url: "https://example.com", stats: [["3,4M", "abonnés"], ["TikTok", "réseau principal"]] },
      { id: "noah", name: "Noah", color: "#0e7490", photo: null, tag: "Musique et covers",
        desc: "Covers acoustiques et compositions originales : Noah a fait chanter toute la salle.",
        url: "https://example.com", stats: [["1,1M", "abonnés"], ["Instagram", "réseau principal"]] },
      { id: "zoe", name: "Zoé", color: "#c2410c", photo: null, tag: "Voyage et aventure",
        desc: "Road trips, spots secrets et vlogs immersifs : Zoé a raconté ses meilleures aventures.",
        url: "https://example.com", stats: [["920K", "abonnés"], ["YouTube", "réseau principal"]] },
      { id: "hugo", name: "Hugo", color: "#4338ca", photo: null, tag: "Business et entrepreneuriat",
        desc: "Conseils concrets et coulisses de ses projets : Hugo a partagé son parcours d’entrepreneur.",
        url: "https://example.com", stats: [["480K", "abonnés"], ["LinkedIn", "réseau principal"]] },
      { id: "nora", name: "Nora", color: "#a21caf", photo: null, tag: "Danse et chorégraphies",
        desc: "Ses chorés deviennent des trends : Nora a enflammé la scène avec une performance live.",
        url: "https://example.com", stats: [["2,7M", "abonnés"], ["TikTok", "réseau principal"]] },
      { id: "maitre-geoff", name: "Maître Geoff", color: "#1e3a8a",
        photo: "assets/influenceurs/maitre-geoff.jpg", face: "assets/influenceurs/maitre-geoff-face.jpg", focus: "47% 20%",
        tag: "Farces chics et flegme absolu",
        desc: "Le gourou sérénité : un flegme à toute épreuve et des canulars invisibles. Il piège son équipe et ses invités en silence, sans jamais hausser le ton. « Respire. Je prépare quelque chose. »",
        url: "https://example.com", stats: [["108K", "abonnés"], ["@MaitreGeoff", "pseudo"]] },
      { id: "florian", name: "Florian", agency: "Six Doigts", color: "#4d5d1e",
        photo: "assets/six-doigts/florian.webp", face: "assets/six-doigts/florian-face.webp", focus: "44% 20%",
        tag: "Démêlage et tech",
        desc: "Florian « Bobine » Cordier, Démineur Principal en Démêlage. Il désamorce les pires nœuds sous-bureau et reconnaît 35 types de câbles Ethernet au toucher. « Ne tirez jamais sur le fil rouge ! »",
        url: "https://six-doigts-eight.vercel.app/talents/florian", stats: [["100", "câbles démêlés sans rien couper"], ["0", "réseau wi-fi (il est allergique)"]] },
      { id: "gala", name: "Gala", agency: "Six Doigts", color: "#5b4a6e",
        photo: "assets/six-doigts/gala.webp", face: "assets/six-doigts/gala-face.webp", focus: "53% 15%",
        tag: "Lifestyle et coiffure",
        desc: "Gala « Roucoule », coiffeuse et influenceuse lifestyle des pigeons. Brosse à plumes, robe en duvet et sac « Graines de luxe » : elle relooke les pigeons des villes, un brushing à la fois. « Un pigeon bien coiffé est un pigeon respecté ! »",
        url: "https://six-doigts-eight.vercel.app/talents/gala", stats: [["2 500", "pigeons coiffés cette année"], ["30 s", "pour un brushing express"]] }
    ]
  }
];
