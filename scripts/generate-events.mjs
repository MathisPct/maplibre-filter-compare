// Génère public/data/events.geojson : des points répartis autour de villes françaises.
// Usage : node scripts/generate-events.mjs [nombre]   (défaut : 3000)
//
// `fullTextSearch` imite ce que ferait le back : titre + description concaténés
// puis normalisés (minuscules, sans accents, espaces compactés). La normalisation
// doit rester identique à src/app/core/normalize.ts.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COUNT = Number(process.argv[2] ?? 3000);
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'events.geojson');

function normalizeText(value) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Générateur pseudo-aléatoire déterministe (mulberry32) : mêmes données à chaque exécution.
let seed = 42;
function random() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(random() * arr.length)];

const CITIES = [
  ['Paris', 2.3522, 48.8566, 10], ['Lyon', 4.8357, 45.764, 5], ['Marseille', 5.3698, 43.2965, 5],
  ['Toulouse', 1.4442, 43.6047, 4], ['Nice', 7.262, 43.7102, 3], ['Nantes', -1.5536, 47.2184, 3],
  ['Strasbourg', 7.7521, 48.5734, 3], ['Montpellier', 3.8767, 43.6108, 3], ['Bordeaux', -0.5792, 44.8378, 4],
  ['Lille', 3.0573, 50.6292, 4], ['Rennes', -1.6778, 48.1173, 3], ['Reims', 4.0317, 49.2583, 2],
  ['Le Havre', 0.1079, 49.4944, 2], ['Saint-Étienne', 4.3872, 45.4397, 2], ['Toulon', 5.928, 43.1242, 2],
  ['Grenoble', 5.7245, 45.1885, 2], ['Dijon', 5.0415, 47.322, 2], ['Angers', -0.5632, 47.4784, 2],
  ['Nîmes', 4.3601, 43.8367, 2], ['Clermont-Ferrand', 3.087, 45.7772, 2], ['Brest', -4.4861, 48.3904, 2],
  ['Limoges', 1.2611, 45.8336, 1], ['Tours', 0.6848, 47.3941, 2], ['Amiens', 2.2957, 49.8941, 1],
  ['Metz', 6.1757, 49.1193, 1], ['Besançon', 6.0241, 47.238, 1], ['Perpignan', 2.8954, 42.6887, 1],
  ['Orléans', 1.9093, 47.9029, 1], ['Rouen', 1.0993, 49.4432, 2], ['Caen', -0.3707, 49.1829, 1],
  ['Avignon', 4.8055, 43.9493, 1], ['Annecy', 6.1294, 45.8992, 1], ['La Rochelle', -1.1511, 46.1603, 1],
  ['Poitiers', 0.3404, 46.5802, 1], ['Pau', -0.3708, 43.2951, 1], ['Bayonne', -1.4748, 43.4929, 1],
];
const WEIGHTED_CITIES = CITIES.flatMap((c) => Array(c[3]).fill(c));

const CATEGORIES = {
  concert: { titles: ['Concert', 'Récital', 'Soirée électro', 'Fanfare'], what: ['jazz', 'rock', 'musique de chambre', 'chorale', 'hip-hop'] },
  exposition: { titles: ['Exposition', 'Vernissage', 'Galerie éphémère'], what: ['photographie', 'peinture', 'sculpture', 'art numérique', 'céramique'] },
  sport: { titles: ['Course', 'Tournoi', 'Randonnée', 'Régate'], what: ['de quartier', 'nocturne', 'en famille', 'inter-clubs'] },
  marche: { titles: ['Marché', 'Brocante', 'Foire'], what: ['de Noël', 'des producteurs', 'aux livres', 'artisanal', 'gourmand'] },
  conference: { titles: ['Conférence', 'Table ronde', 'Atelier'], what: ['sur l\'écologie', 'sur l\'histoire locale', 'sur le numérique', 'sur la santé'] },
  festival: { titles: ['Festival', 'Fête', 'Carnaval'], what: ['des lumières', 'de la musique', 'du cinéma', 'de rue', 'médiéval'] },
};
const PLACES = ['place de la Mairie', 'parc municipal', 'centre-ville', 'quai du port', 'salle des fêtes', 'médiathèque', 'théâtre', 'gymnase'];
const EXTRAS = ['Entrée libre.', 'Réservation conseillée.', 'Buvette sur place.', 'Accessible aux personnes à mobilité réduite.', 'Animations pour les enfants.', 'Annulé en cas de pluie.'];

const DAY = 86_400_000;
const PERIOD_START = Date.UTC(2026, 0, 1);
const PERIOD_DAYS = 365;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

const features = [];
for (let i = 0; i < COUNT; i++) {
  const [city, lon, lat] = pick(WEIGHTED_CITIES);
  const category = pick(Object.keys(CATEGORIES));
  const { titles, what } = CATEGORIES[category];
  const title = `${pick(titles)} ${pick(what)} à ${city}`;
  const description = `Rendez-vous ${pick(PLACES)}. ${pick(EXTRAS)} ${pick(EXTRAS)}`;

  const startMs = PERIOD_START + Math.floor(random() * PERIOD_DAYS) * DAY;
  // Durées surtout courtes, quelques événements longs (expositions…).
  const days = random() < 0.8 ? Math.floor(random() * 3) : 7 + Math.floor(random() * 60);
  const endMs = startMs + days * DAY;

  // Dispersion autour de la ville (~0 à 25 km), plus serrée au centre.
  const r = 0.25 * Math.pow(random(), 1.7);
  const a = random() * 2 * Math.PI;

  features.push({
    type: 'Feature',
    id: i + 1,
    geometry: { type: 'Point', coordinates: [+(lon + r * Math.cos(a) * 1.4).toFixed(5), +(lat + r * Math.sin(a)).toFixed(5)] },
    properties: {
      id: i + 1,
      title,
      description,
      // Dates ISO AAAA-MM-JJ : elles se comparent correctement comme chaînes,
      // aussi bien en JS que dans une expression MapLibre.
      start: iso(startMs),
      end: iso(endMs),
      category,
      fullTextSearch: normalizeText(`${title} ${description}`),
    },
  });
}

writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`${features.length} points écrits dans ${OUT}`);
