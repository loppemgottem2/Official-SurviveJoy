// Every unit in a fight gets its own first name, picked from names that suit what it is (a Knight Steve,
// a Shell Warrior Olulu). No two units in the same fight share a name.

const NAMES: Record<string, string[]> = {
  peasant: ['Tom', 'Hob', 'Wat', 'Ned', 'Perkin', 'Jory', 'Dunstan', 'Ada'],
  farmer: ['Barley', 'Clem', 'Otis', 'Mabel', 'Rufus', 'Silas', 'Tilly', 'Hayden'],
  guard: ['Gareth', 'Bram', 'Ulric', 'Hector', 'Osric', 'Rowan', 'Edda', 'Wulf'],
  archer: ['Wren', 'Fletch', 'Ash', 'Hawk', 'Linden', 'Sparrow', 'Kestrel', 'Yew'],
  crossbowman: ['Bolt', 'Quentin', 'Dirk', 'Vance', 'Garrick', 'Thorne', 'Bertram', 'Kaspar'],
  knight: ['Steve', 'Percival', 'Roland', 'Galen', 'Aldric', 'Cedric', 'Leopold', 'Tristan'],
  king: ['Edmund', 'Alfred', 'Harold', 'Leofric', 'Aurelius', 'Godwin', 'Casimir', 'Magnus'],
  forager: ['Fern', 'Bramble', 'Sorrel', 'Moss', 'Hazel', 'Burdock', 'Rue', 'Thistle'],
  shellwarrior: ['Olulu', 'Kalani', 'Nalu', 'Mako', 'Keoni', 'Lani', 'Pika', 'Tula'],
  scarecrow: ['Hayseed', 'Stitch', 'Burlap', 'Straw Jack', 'Patch', 'Crowley', 'Rags', 'Button'],
  pirate: ['Redbeard', 'Bones McGee', 'Salty Pete', 'One-Eye', 'Barnacle Bill', 'Flint', 'Mad Morgan', 'Cutter'],
  frogman: ['Croak', 'Ribbit', 'Bog', 'Lily', 'Toady', 'Puddle', 'Glub', 'Reed'],
  goblin: ['Snik', 'Grub', 'Zog', 'Nix', 'Gizz', 'Skab', 'Mugwort', 'Ratch'],
  skeleton: ['Rattles', 'Bones', 'Clatter', 'Sculley', 'Marrow', 'Tibia', 'Femur', 'Dusty'],
  zombie: ['Groan', 'Shamble', 'Mort', 'Rotgut', 'Moldy', 'Lurch', 'Gnaw', 'Grimsby'],
  apprentice: ['Pip', 'Merrin', 'Tobin', 'Alder', 'Quill', 'Tamsin', 'Bix', 'Lisle'],
  werewolf: ['Fang', 'Howl', 'Grizz', 'Vargr', 'Lyle', 'Moonjaw', 'Ragnar', 'Shag'],
  wizard: ['Aldous', 'Merrick', 'Zephyr', 'Balthus', 'Orrin', 'Thaddeus', 'Morwen', 'Elias'],
  angel: ['Seraphine', 'Aurel', 'Celeste', 'Gabriel', 'Lumina', 'Elyon', 'Caelum', 'Verity'],
};
const SPARE = ['Bob', 'Kit', 'Max', 'Sam', 'Lou', 'Jo', 'Al', 'Bea'];

/** Names for everyone in one fight, in order. Each unit's seed picks where in its list it starts, so the same
 *  unit in the same spot gets the same name every time; a name already taken in this fight is skipped. */
export function nameUnits(units: { type: string; seed: number }[]): string[] {
  const used = new Set<string>();
  return units.map(({ type, seed }) => {
    const list = NAMES[type] ?? SPARE;
    for (let i = 0; i < list.length; i++) {
      const n = list[(Math.abs(seed) + i) % list.length];
      if (!used.has(n)) { used.add(n); return n; }
    }
    let k = 2; while (used.has(list[0] + ' ' + k)) k++; // more of one kind than it has names: Steve 2
    used.add(list[0] + ' ' + k); return list[0] + ' ' + k;
  });
}

// ---- enemies: one name each in the whole game ----
// Every enemy spot on the map (a level and its slot in that team) has its own name that no other enemy anywhere has:
// a first name that suits its kind plus a family name or title (Tom Mudfoot, Steve the Bold). No numbers.
const EPITHETS = ['the Bold', 'the Grim', 'the Swift', 'the Loud', 'the Sly', 'the Brave', 'the Meek', 'the Tall', 'the Short', 'the Wise', 'the Wild', 'the Old',
  'the Young', 'the Lucky', 'the Grumpy', 'the Quiet', 'the Mighty', 'the Sneaky', 'the Stout', 'the Fierce', 'the Lazy', 'the Proud', 'the Red', 'the Grey',
  'Mudfoot', 'Ironside', 'Blackwood', 'Stonehand', 'Oakheart', 'Fairweather', 'Thornbury', 'Ashdown', 'Coldbrook', 'Hollowell', 'Underhill', 'Bramblebee',
  'Crowfield', 'Duskwood', 'Emberly', 'Fenwick', 'Gristlewood', 'Hawthorne', 'Kettleby', 'Longbottom', 'Marshwell', 'Nettlefold', 'Puddlewick', 'Quickstep'];
const typeOff = (type: string) => [...type].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % EPITHETS.length;
/** the k-th name for a kind (k = 0, 1, 2...): every k up to (its names x 48) gives a different one */
const fullName = (type: string, k: number) => {
  const list = NAMES[type] ?? SPARE, n = list.length;
  const E = EPITHETS.length, r = k % E, q = Math.floor(k / E); // (r, q) -> (title, first name) never repeats
  return `${list[(r + q) % n]} ${EPITHETS[(r * 7 + typeOff(type)) % E]}`;
};
let enemyMap: Map<string, string> | null = null;
/** The name of the enemy in slot i of level id (of this kind). Worked out once for the whole map, in level order. */
export function enemyName(levels: { id: number; enemies: [string, ...unknown[]][] }[], id: number, i: number, type: string): string {
  if (!enemyMap) {
    enemyMap = new Map(); const next = new Map<string, number>();
    for (const l of levels) l.enemies.forEach(([t], j) => { const k = next.get(t) ?? 0; next.set(t, k + 1); enemyMap!.set(`${l.id}:${j}:${t}`, fullName(t, k)); });
  }
  // the secret levels (their teams change) take names from the far end of each kind's list, which the map never reaches
  return enemyMap.get(`${id}:${i}:${type}`) ?? fullName(type, (NAMES[type] ?? SPARE).length * EPITHETS.length - 1 - i);
}
