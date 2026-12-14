/* Les œuvres affichées en fond, et le choix de l'œuvre selon le dossier.
   Pour ajouter une image : img/nom.jpg (1280 px de large), img/nom-s.jpg (500 px), puis une ligne ici. */

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
const PD = 'Domaine public';
const BY_SA = 'CC BY-SA 3.0';

/* position : partie de l'image à garder visible quand elle est recadrée. */
const ART = {
  bibliotheque: { title: 'Bibliothèque de l\'abbaye d\'Admont', author: 'photo Jorge Royan', licence: BY_SA, file: 'Austria_-_Admont_Abbey_Library_-_1326.jpg', position: '50% 60%' },
  philosophie: { title: 'L\'École d\'Athènes', author: 'Raphaël', licence: PD, file: '%22The_School_of_Athens%22_by_Raffaello_Sanzio_da_Urbino.jpg', position: '50% 62%' },
  antique: { title: 'La Mort de Socrate', author: 'Jacques-Louis David', licence: PD, file: 'David_-_The_Death_of_Socrates.jpg', position: '50% 55%' },
  christianisme: { title: 'Déisis, Sainte-Sophie', author: 'photo Myrabella', licence: PD, file: 'Deesis_mosaic_Hagia_Sophia.jpg', position: '50% 30%' },
  religions: { title: 'La grande nef de Sainte-Sophie', author: 'Gaspare Fossati et Louis Haghe', licence: PD, file: 'Gaspare_Fossati_-_Louis_Haghe_-_Vue_g%C3%A9n%C3%A9rale_de_la_grande_nef,_en_regardant_l%27occident_(Hagia_Sophia_-_Ayasofya_Mosque_nave).jpg', position: '50% 62%' },
  islam: { title: 'Coupole de la mosquée du Cheikh Lotfallah, Ispahan', author: 'photo Phillip Maiwald (Nikopol)', licence: BY_SA, file: 'Isfahan_Lotfollah_mosque_ceiling_symmetric.jpg' },
  'ancien-testament': { title: 'Moïse et les Tables de la Loi', author: 'Rembrandt', licence: PD, file: 'Rembrandt_-_Moses_with_the_Ten_Commandments_-_Google_Art_Project.jpg', position: '50% 28%' },
  anthropologie: { title: 'La Création d\'Adam', author: 'Michel-Ange', licence: PD, file: 'The_Creation_of_Adam_perspective_fix.jpg' },
  christologie: { title: 'Christ Pantocrator du Sinaï', author: 'icône du VIe siècle', licence: PD, file: 'CHRIST_PANTOCRATOR-SINAI(6th_Century).jpg', position: '50% 29%' },
  ecclesiologie: { title: 'La Pentecôte', author: 'icône', licence: PD, file: 'Pentecost_icon.jpg', position: '50% 48%' },
  concile: { title: 'Le premier concile de Nicée', author: 'Michel Damaskinos', licence: PD, file: 'First_Council_of_Nicaea_Michael_Damaskinos.png', position: '50% 30%' },
  biblique: { title: 'La résurrection de Lazare, Évangiles de Rossano', author: 'manuscrit du VIe siècle', licence: PD, file: 'Raising_of_Lazarus_manuscript,_Rossano_Gospels.jpg' },
  protologie: { title: 'Le Jardin d\'Éden', author: 'Thomas Cole', licence: PD, file: 'Thomas_Cole_-_The_Garden_of_Eden_(1828).jpg' },
  sacrements: { title: 'La Cène', author: 'Simon Ouchakov', licence: PD, file: 'Simon_ushakov_last_supper_1685.jpg', position: '50% 40%' },
  soteriologie: { title: 'L\'Anastasis, église de la Chora', author: 'photo Neuceu', licence: PD, file: 'Chora_Anastasis.jpg', position: '50% 48%' },
  theologie: { title: 'La Trinité', author: 'Andreï Roublev', licence: PD, file: 'Andrey_Rublev_-_%D0%A1%D0%B2._%D0%A2%D1%80%D0%BE%D0%B8%D1%86%D0%B0_-_Google_Art_Project.jpg', position: '50% 32%' },
  spiritualite: { title: 'L\'Échelle sainte, monastère Sainte-Catherine du Sinaï', author: 'icône du XIIe siècle', licence: PD, file: 'The_Ladder_of_Divine_Ascent_Monastery_of_St_Catherine_Sinai_12th_century.jpg', position: '50% 38%' },
  catholicisme: { title: 'Intérieur de Saint-Pierre de Rome', author: 'Giovanni Paolo Panini', licence: 'CC0', file: 'Giovanni_Paolo_Panini,_Interior_of_Saint_Peter%27s,_Rome,_c._1754,_NGA_50884.jpg', position: '50% 65%' },
  protestantisme: { title: 'Luther à la diète de Worms', author: 'Anton von Werner', licence: PD, file: 'Luther_at_the_Diet_of_Worms.jpg' },
  athos: { title: 'Monastère de Simonos Petra, mont Athos', author: 'photo Michalis Famelis', licence: BY_SA, file: 'Simonopetra_Aug2006.jpg', position: '50% 35%' },
  politique: { title: 'Cicéron dénonce Catilina', author: 'Cesare Maccari', licence: PD, file: 'Cicero_Denounces_Catiline_in_the_Roman_Senate_by_Cesare_Maccari.png' },
  communication: { title: 'L\'Oraison funèbre de Périclès', author: 'Philipp Foltz', licence: PD, file: 'Discurso_funebre_pericles.PNG', position: '50% 35%' },
  sociologie: { title: 'La Tour de Babel', author: 'Pieter Bruegel l\'Ancien', licence: PD, file: 'Pieter_Bruegel_the_Elder_-_The_Tower_of_Babel_(Vienna)_-_Google_Art_Project_-_edited.jpg', position: '50% 40%' },
  geopolitique: { title: 'Nova totius terrarum orbis tabula', author: 'Henricus Hondius', licence: PD, file: 'Nova_totius_Terrarum_Orbis_geographica_ac_hydrographica_tabula_(Hendrik_Hondius)_balanced.jpg' },
  international: { title: 'Le Congrès de Vienne', author: 'd\'après Jean-Baptiste Isabey', licence: PD, file: 'Congresso_de_Viena,_1819.jpg', position: '50% 60%' },
  livres: { title: 'Le Rat de bibliothèque', author: 'Carl Spitzweg', licence: PD, file: 'Carl_Spitzweg_-_%22The_Bookworm%22.jpg', position: '50% 28%' },
  sciences: { title: 'Le Philosophe faisant un exposé sur le planétaire', author: 'Joseph Wright of Derby', licence: PD, file: 'Wright_of_Derby,_The_Orrery.jpg', position: '50% 45%' },
  economie: { title: 'Le Prêteur et sa femme', author: 'Quentin Metsys', licence: PD, file: 'Massysm_Quentin_%E2%80%94_The_Moneylender_and_his_Wife_%E2%80%94_1514.jpg', position: '50% 38%' },
  psychologie: { title: 'Le Voyageur contemplant une mer de nuages', author: 'Caspar David Friedrich', licence: PD, file: 'Caspar_David_Friedrich_-_Wanderer_above_the_sea_of_fog.jpg', position: '50% 42%' },
  culture: { title: 'Vues de la Rome antique', author: 'Giovanni Paolo Panini', licence: PD, file: 'Pannini,_Giovanni_Paolo_-_Gallery_of_Views_of_Ancient_Rome_-_1758.JPG', position: '50% 55%' },
};

/* Début de mot dans un nom de dossier → œuvre. La première règle qui convient gagne,
   en partant du dossier le plus précis. */
const ART_RULES = [
  ['testament', 'ancien-testament'], ['anthropolog', 'anthropologie'], ['christolog', 'christologie'],
  ['ecclesiolog', 'ecclesiologie'], ['escatholog', 'spiritualite'], ['eschatolog', 'spiritualite'],
  ['escathol', 'spiritualite'], ['concile', 'concile'], ['encyclique', 'concile'], ['biblique', 'biblique'],
  ['protolog', 'protologie'], ['sacrement', 'sacrements'], ['sacramentolog', 'sacrements'],
  ['soteriolog', 'soteriologie'], ['catholic', 'catholicisme'], ['protestant', 'protestantisme'],
  ['islam', 'islam'], ['coran', 'islam'], ['sites', 'athos'], ['theolog', 'theologie'],
  ['christianisme', 'christianisme'], ['orthodox', 'christianisme'], ['religion', 'religions'],
  ['spiritualit', 'spiritualite'], ['antique', 'antique'], ['philosoph', 'philosophie'],
  ['sociolog', 'sociologie'], ['geopolit', 'geopolitique'], ['international', 'international'],
  ['politique', 'politique'], ['ideolog', 'politique'], ['communication', 'communication'],
  ['rhetorique', 'communication'], ['econom', 'economie'], ['finance', 'economie'],
  ['livre', 'livres'], ['lecture', 'livres'], ['science', 'sciences'],
  ['psycholog', 'psychologie'], ['developpement', 'psychologie'], ['culture', 'culture'], ['histoire', 'culture'],
];

function artFor(pa) {
  for (const part of [...pa].reverse()) {
    const words = plain(part).split(/[^a-z]+/);
    const rule = ART_RULES.find(([start]) => words.some(word => word.startsWith(start)));
    if (rule) return rule[1];
  }
  return 'bibliotheque';
}

/* small : version légère pour les cartes et les vignettes. */
function artImage(key, { small = false, lazy = small } = {}) {
  return `<img class="art" src="img/${key}${small ? '-s' : ''}.jpg" alt="" ${lazy ? 'loading="lazy"' : 'fetchpriority="high"'}
    style="object-position:${ART[key].position || '50% 50%'}">`;
}
