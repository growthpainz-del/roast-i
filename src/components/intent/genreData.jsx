// Frenzy Productions genre + sub-genre taxonomy.
// Two-tier: root family → creative sub-genres. The Signature tier promotes
// Frenzy's invented hybrids to first-class selectable tags.
// Used by DeclareWizard's genre + subgenre steps.

export const GENRE_TAXONOMY = [
  {
    family: 'Trap',
    subs: ['Nocturnal Trap', 'Ethereal Trap', 'Latin Trap', 'Trapalachian', 'West Coast Trap', 'Drill Trap', 'Phonk Trap', 'Dark Choral Trap', 'Cinematic Trap'],
  },
  {
    family: 'R&B / Soul',
    subs: ['Alternative R&B', 'Dark R&B', 'Ethereal R&B', 'Neo-Soul', 'Bedroom R&B', 'PBR&B', 'Industrial R&B', 'Gloom R&B'],
  },
  {
    family: 'Electronic',
    subs: ['Industrial Electronic', 'Dark Synthpop', 'Witch House', 'UK Bass', 'Hyperpop', 'Granular Electronic', 'Coldwave', 'Dungeon Synth', 'Ambient Techno', 'Glitch Hop'],
  },
  {
    family: 'Hip-Hop',
    subs: ['Alternative Hip-Hop', 'Abstract Hip-Hop', 'Conscious Trap', 'Experimental Hip-Hop', 'Cloud Rap', 'Horrorcore', 'Spoken-Word Hip-Hop'],
  },
  {
    family: 'EDM Pop',
    subs: ['Festival EDM Pop', 'Tropical House Pop', 'Future Bass Pop', 'Progressive House Pop', 'Electro Pop', 'Big Room Pop', 'Melodic Dubstep Pop', 'Chainsmoker Pop'],
  },
  {
    family: 'Pop',
    subs: ['Dark Pop', 'Industrial Pop', 'Cold Pop', 'Art Pop', 'Dream Pop', 'Anti-Pop', 'Hyperpop', 'Chamber Pop'],
  },
  {
    family: 'Lo-Fi Trap',
    subs: ['Lo-Fi Trap', 'Chillhop Trap', 'Jazzhop Trap', 'Dusty Trap', 'Bedroom Lo-Fi Trap', 'Vaporwave Trap', 'Nostalgic Trap', 'Rainy Night Trap'],
  },
  {
    family: 'Folk / Organic',
    subs: ['Trapalachian', 'Dark Folk', 'Neofolk', 'Freak Folk', 'Ghost Folk', 'Electro-Folk'],
  },
  {
    family: 'Rock',
    subs: ['Alternative Rock', 'Art Rock', 'Indie Rock', 'Grunge', 'Post-Rock', 'Garage Rock'],
  },
  {
    family: 'Signature',
    subs: ['Hybrid Electronic Trap', 'Bilingual Femme Trap', 'West Coast Trap New Rap', 'Cold Pop / Industrial Pop', 'Nocturnal Club / Ethereal Trap'],
  },
];

export const GENRE_FAMILIES = GENRE_TAXONOMY.map(g => g.family);

export function subsForFamily(family) {
  const entry = GENRE_TAXONOMY.find(g => g.family === family);
  return entry ? entry.subs : [];
}