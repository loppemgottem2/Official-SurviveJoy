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
