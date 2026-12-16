/* Réglages du site : dépôt GitHub, mot de passe, catégories, citations, musique. */

const CONFIG = {
  user: 'Mtr69taf',
  repo: 'ma-base-connaissances',
  branch: 'main',
  root: 'Clé USB',
  // Inutilisé : le mot de passe ouvre le coffre (js/vault-data.js).
  passwordHash: '',
  historySize: 40,
  pdfjs: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/',
};

/* Mot trouvé dans un nom de dossier ou de fichier → catégorie. */
const CATEGORY_WORDS = {
  philosophie: 'Philosophie', metaphysique: 'Philosophie', antique: 'Philosophie',
  islam: 'Islam', coran: 'Islam',
  christianisme: 'Christianisme', orthodoxe: 'Christianisme', theologie: 'Christianisme',
  catholique: 'Christianisme', bible: 'Christianisme',
  religions: 'Religions', spiritualite: 'Religions',
  politique: 'Politique', ideologies: 'Politique',
  sociologie: 'Sociologie', geopolitique: 'Sociologie',
  livres: 'Livres', litterature: 'Livres', lecture: 'Livres',
  sciences: 'Sciences', physique: 'Sciences', mathematiques: 'Sciences', biologie: 'Sciences',
  psychologie: 'Psychologie', psychiatrie: 'Psychologie',
  economie: 'Économie', finance: 'Économie',
  communication: 'Communication', rhetorique: 'Communication', debat: 'Communication',
  developpement: 'Développement',
  culture: 'Culture', humanites: 'Culture', art: 'Culture',
};

/* Reliures des livres. color : cuir · ink : dorure du titre */
const CATEGORIES = {
  Philosophie:   { color: '#8a5a1c', ink: '#fdebc0' },
  Islam:         { color: '#1d4f40', ink: '#f1dfa6' },
  Christianisme: { color: '#7c2418', ink: '#f6dca0' },
  Religions:     { color: '#4d1f35', ink: '#f3d9a4' },
  Politique:     { color: '#1f3358', ink: '#efdca8' },
  Sociologie:    { color: '#24535b', ink: '#f4e3b4' },
  Livres:        { color: '#5b3a22', ink: '#f5dca6' },
  Sciences:      { color: '#2b2f3d', ink: '#e9d49b' },
  Psychologie:   { color: '#564a66', ink: '#f5e6c0' },
  'Économie':    { color: '#4b5424', ink: '#f6e8b6' },
  'Développement': { color: '#8b421c', ink: '#fde6bd' },
  Communication: { color: '#e4d5b4', ink: '#4a2b16' },
  Culture:       { color: '#6e3346', ink: '#f7dfb2' },
  default:       { color: '#3a2a1d', ink: '#f0d9a0' },
};

const QUOTES = {
  Philosophie: [
    { q: 'La seule vraie sagesse est de savoir que l\'on ne sait rien.', a: 'Socrate' },
    { q: 'Je pense, donc je suis.', a: 'Descartes' },
  ],
  Islam: [{ q: 'Cherchez le savoir de la naissance jusqu\'à la mort.', a: 'Hadith du Prophète' }],
  Christianisme: [
    { q: 'La vérité vous rendra libres.', a: 'Jean 8:32' },
    { q: 'Aime ton prochain comme toi-même.', a: 'Marc 12:31' },
  ],
  Religions: [{ q: 'Toutes les religions sont des langues différentes pour dire la même vérité.', a: 'Tolstoï' }],
  Politique: [{ q: 'La politique est l\'art du possible.', a: 'Bismarck' }],
  Sociologie: [{ q: 'L\'homme est un animal social.', a: 'Aristote' }],
  Livres: [{ q: 'Un livre est un ami qui ne trahit jamais.', a: 'Victor Hugo' }],
  Sciences: [{ q: 'Le hasard ne favorise que les esprits préparés.', a: 'Pasteur' }],
  Psychologie: [{ q: 'Connais-toi toi-même.', a: 'Socrate' }],
  'Économie': [{ q: 'L\'inflation, c\'est la taxation sans législation.', a: 'Milton Friedman' }],
  'Développement': [{ q: 'Deviens ce que tu es.', a: 'Nietzsche' }],
  Communication: [{ q: 'Mieux vaut une bonne question qu\'une mauvaise réponse.', a: 'Proverbe' }],
  Culture: [{ q: 'L\'art lave notre âme de la poussière du quotidien.', a: 'Picasso' }],
  default: [
    { q: 'Savoir que l\'on ne sait rien, c\'est le début de la sagesse.', a: 'Socrate' },
    { q: 'L\'éducation est l\'arme la plus puissante pour changer le monde.', a: 'Nelson Mandela' },
  ],
};

/* Identifiants YouTube de l'ambiance musicale par catégorie. */
const MUSIC = {
  default: { label: 'Bibliothèque', id: 'jfKfPfyJRdk' },
  Philosophie: { label: 'Réflexion', id: '77ZozI0rw7w' },
  Islam: { label: 'Nasheeds', id: 'l3ezZTbTmUk' },
  Christianisme: { label: 'Orthodoxe', id: 'f3lFpLkiu8U' },
  Sciences: { label: 'Focus', id: 'WPni755-Krg' },
  Culture: { label: 'Jazz', id: 'Dx5qFachd3A' },
};
