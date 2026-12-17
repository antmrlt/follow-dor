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

// Anti-triche : clé reCAPTCHA Enterprise utilisée par Firebase App Check
// (invisible pour les votants). Publique elle aussi. "" = désactivé.
export const APP_CHECK_KEY = "6LdQSUkuAAAAAD9w68rCY5kdQ_QtZN2PEK24NPtE";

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
      { id: "sous-influence", name: "Sous Influence", color: "#d93600", photo: "assets/sous-influence/logo.webp", tag: "L’agence qui contrôle les algorithmes",
        desc: "Propulsez votre marque dans la stratosphère digitale. Depuis 2024 (ou 2023, on sait plus), une sélection de talents triée sur le volet. Le volet était cassé.",
        url: "https://sous-influence-0767b0.gitlab.io/", stats: [["0 %", "de taux d’engagement"], ["0 €", "de CA généré"], ["0", "campagne réussie"]] },
      { id: "six-doigts", name: "Six Doigts", color: "#b9473f", photo: "assets/six-doigts/logo.webp", tag: "Agence de talents IA",
        desc: "Agence de talents IA basée à Bordeaux. Ses talents sont des marionnettes numériques qui vivent sur son site et attendent qu’on tire leurs fils. « Nos talents n’ont ni ego, ni jet-lag, ni bad buzz. Juste des fils, et des résultats. »",
        url: "https://six-doigts-eight.vercel.app/", stats: [["5", "talents"], ["Bordeaux", "ville"], ["100 %", "IA"]] },
      { id: "flopify", name: "Flopify", color: "#c2360a", photo: "assets/flopify/logo.webp", tag: "Agence d’influence décalée",
        desc: "Flopify transforme un brief de marque en sketch ou en série sociale, puis le confie au talent qui a le plus de chances de le prendre de travers. « Tout est sous contrôle. (non) »",
        url: "https://flopify.pages.dev/", stats: [["5", "talents"], ["0", "brief respecté"], ["100 %", "IA"]] },
      { id: "la-niche", name: "La Niche", color: "#161616", photo: "assets/la-niche/logo.svg", tag: "Too niche to ignore",
        desc: "Agence de talents IA. À La Niche, une idée fixe devient un personnage : un nom, une façon de parler, de petites manies. Puis une question : qu’est-ce qu’il ferait de ce produit ? Les meilleurs dans leur domaine. Souvent les seuls.",
        url: "https://laniche.pierrelepottier.chatgpt.site/", stats: [["4", "talents"], ["13", "partenariats"], ["100 %", "IA"]] },
      { id: "maison-bluff", name: "Maison Bluff", color: "#4b1b33", photo: "assets/maison-bluff/logo.webp", tag: "On fait parler les marques",
        desc: "L’agence d’influence qui s’occupe de tout : l’idée, le tournage, la diffusion et la fête. Des talents qui prennent tout très au sérieux. « Vous apportez la marque, la maison fait le reste. »",
        url: "https://maison-bluff.vercel.app/", stats: [["3", "talents"], ["6", "marques"], ["1", "toit pour tout faire"]] }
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
      { id: "mo-plafond", name: "Mo Plafond", agency: "Sous Influence", color: "#c2410c",
        photo: "assets/influenceurs/mo-plafond.jpg", face: "assets/influenceurs/mo-plafond-face.jpg", focus: "44% 20%",
        tag: "Streetball et basket",
        desc: "Meneur de streetball de 1,30 m qui filme le basket « à hauteur de sol ». Entre moves techniques, vannes et transmission aux jeunes, il montre le basket que personne ne voit. « Le plafond, c’est dans ta tête. »",
        url: "https://example.com", stats: [["1,30 m", "meneur de jeu"], ["Bordeaux", "Bacalan"]] },
      { id: "sacha", name: "Sacha Rmeur", agency: "Flopify", color: "#7a1f2b",
        photo: "assets/flopify/sacha.webp", face: "assets/flopify/sacha-face.webp", focus: "68% 40%",
        tag: "Coach en séduction",
        desc: "Sacha vend une méthode de séduction infaillible. Il est célibataire depuis 2014. Table pour un, tous les soirs à 19 h 30. « Méthode infaillible. Résultats en cours. »",
        url: "https://flopify.pages.dev/sacha.html", stats: [["1,8 M", "abonnés"], ["@sacha.rmeur", "pseudo"]] },
      { id: "dede", name: "Dédé du Terroir", agency: "Flopify", color: "#4b5a2a",
        photo: "assets/flopify/dede.webp", face: "assets/flopify/dede-face.webp", focus: "50% 30%",
        tag: "DJ & terroir",
        desc: "DJ du dimanche, champion de la chenille catégorie salle des fêtes. Chasse, pêche et platines à Saint-Pantaléon. « Je rends les clés à la mairie avant 22 h. »",
        url: "https://flopify.pages.dev/dede.html", stats: [["380 k", "abonnés"], ["45 min", "de chenille sans interruption"]] },
      { id: "franck", name: "Franck Duroc", agency: "La Niche", color: "#1f2a44",
        photo: "assets/la-niche/franck.webp", face: "assets/la-niche/franck-face.webp", focus: "45% 15%",
        tag: "Le shérif du parking",
        desc: "Uniforme repassé, pause café, puis tournée des lignes, de Paris à Biarritz. « Tant que je serai là, aucune roue ne dépassera de la ligne. »",
        url: "https://laniche.pierrelepottier.chatgpt.site/talent/asvp", stats: [["12 400", "abonnés"], ["@sherif.du.parking", "pseudo"]] },
      { id: "lucien", name: "Lucien Gobli", agency: "La Niche", color: "#3f4a5a",
        photo: "assets/la-niche/lucien.webp", face: "assets/la-niche/lucien-face.webp", focus: "50% 30%",
        tag: "Fan du décor penché",
        desc: "Barbecue, garage, bureau : chez lui, tout penche. « À chaque chute, je rembobine pour voir où ils ont mis les pieds. »",
        url: "https://laniche.pierrelepottier.chatgpt.site/talent/lucien-gobli", stats: [["8 426", "abonnés"], ["@lucien.gobli", "pseudo"]] },
      { id: "bruno", name: "Coach Bruno", agency: "Maison Bluff", color: "#b03a06",
        photo: "assets/maison-bluff/bruno.webp", face: "assets/maison-bluff/bruno-face.webp", focus: "50% 25%",
        tag: "Sport, énergie et pom-pom",
        desc: "Prof de physique à Créteil, persuadé d’être une légende du pom-pom. Il calcule chaque figure au tableau, puis la rate en direct. « Le pom-pom, c’est une science. »",
        url: "https://maison-bluff.vercel.app/talents/bruno", stats: [["2,1 M", "abonnés"], ["@coach.bruno", "pseudo"]] },
      { id: "gaston", name: "Monsieur Gaston", agency: "Maison Bluff", color: "#a3326b",
        photo: "assets/maison-bluff/gaston.webp", face: "assets/maison-bluff/gaston-face.webp", focus: "55% 10%",
        tag: "Coiffure pour poupées",
        desc: "À la tête de 312 poupées, toutes baptisées. Il les coiffe avec le plus grand sérieux, et chaque coupe finit au bol. « Chaque poupée a droit à sa coupe. »",
        url: "https://maison-bluff.vercel.app/talents/gaston", stats: [["4,8 M", "abonnés"], ["@monsieur.gaston", "pseudo"]] }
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
      { id: "maitre-geoff", name: "Maître Geoff", agency: "Sous Influence", color: "#1e3a8a",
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
        url: "https://six-doigts-eight.vercel.app/talents/gala", stats: [["2 500", "pigeons coiffés cette année"], ["30 s", "pour un brushing express"]] },
      { id: "mathilde", name: "Mathilde Stop", agency: "Flopify", color: "#9f1239",
        photo: "assets/flopify/mathilde.webp", face: "assets/flopify/mathilde-face.webp", focus: "68% 25%",
        tag: "Surfeuse de panneaux de signalisation",
        desc: "À Hossegor, elle surfe sur des panneaux de signalisation. Seule rideuse de la discipline. « La vague, c’est une route. Moi, je suis la signalisation. »",
        url: "https://flopify.pages.dev/mathilde.html", stats: [["2,3 M", "abonnés"], ["@surfeusedestop", "pseudo"]] },
      { id: "lena", name: "Léna Malaise", agency: "Flopify", color: "#7c4a1e",
        photo: "assets/flopify/lena.webp", face: "assets/flopify/lena-face.webp", focus: "40% 35%",
        tag: "Malaises du quotidien",
        desc: "Un malaise toutes les onze minutes. Elle fait coucou aux gens qui ne la saluent pas. « Merci, vous aussi ! »",
        url: "https://flopify.pages.dev/lena.html", stats: [["1,2 M", "abonnés"], ["n° 1 248", "malaise du jour"]] },
      { id: "lea", name: "Léa Vocale", agency: "Flopify", color: "#1e5a8a",
        photo: "assets/flopify/lea.webp", face: "assets/flopify/lea-face.webp", focus: "58% 35%",
        tag: "Vocaux & podcast",
        desc: "Ses vocaux durent quatorze minutes. Sa mère en a fait un podcast. Elle ne décroche jamais, mais elle répond en vocal. « Bon, je vais faire court. »",
        url: "https://flopify.pages.dev/lea.html", stats: [["812 k", "auditeurs"], ["14 min", "par vocal"]] },
      { id: "felipe", name: "Felipe Vicente", agency: "La Niche", color: "#1d3f8f",
        photo: "assets/la-niche/felipe.webp", face: "assets/la-niche/felipe-face.webp", focus: "50% 20%",
        tag: "Maître Élégance, grand sapologue",
        desc: "« L’élégance n’est pas un choix, c’est un héritage. » Chapeau rouge, carreaux et bleu royal : chez Felipe, la classe ne s’explique pas, elle se porte.",
        url: "https://laniche.pierrelepottier.chatgpt.site/talent/felipe-vicente", stats: [["126 800", "abonnés"], ["2", "partenariats"]] },
      { id: "enora", name: "Enora Guillou", agency: "La Niche", color: "#6b5200",
        photo: "assets/la-niche/enora.webp", face: "assets/la-niche/enora-face.webp", focus: "50% 25%",
        tag: "La Sauterelle bretonne",
        desc: "Elle ne marche plus depuis 2006. Bâton sauteur à plein temps, de Douarnenez au reste du monde. Kenavo !",
        url: "https://laniche.pierrelepottier.chatgpt.site/talent/enora-guillou", stats: [["48 600", "abonnés"], ["2006", "dernier pas"]] },
      { id: "lucila", name: "Lucila Dinamita", agency: "Maison Bluff", color: "#b3125a",
        photo: "assets/maison-bluff/lucila.webp", face: "assets/maison-bluff/lucila-face.webp", focus: "50% 15%",
        tag: "Catch en tutu",
        desc: "Chargée de formation la semaine, catcheuse le dimanche, en costume de sumo gonflable et tutu. Elle a perdu 46 combats sur 48. « Je ne tombe pas, je rebondis. »",
        url: "https://maison-bluff.vercel.app/talents/lucile", stats: [["6,4 M", "abonnés"], ["@lucila.dinamita", "pseudo"]] }
    ]
  }
];
