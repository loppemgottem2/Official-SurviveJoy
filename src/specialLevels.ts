// Extra levels added after the main trail, so no existing level changes its number or spot. Each hangs off one
// level of the trail (link) by its own short trail. Teams and Estimated Levels were worked out with the battle
// simulator (scratch tool gen-special.cjs): purple levels are about 1.3x as hard as the boss levels around them (no
// bosses), dark purple ones another 1.3x harder with a boss; the little boat sits by the pirate ship.
import type { AreaId, Foe } from './rpgmap';
import type { Theme } from './battle3d';

export type SpecialKind = 'purple' | 'dark' | 'boat';
export interface Special { kind: SpecialKind; name: string; x: number; y: number; link: number; area: AreaId; theme: Theme; est: number; enemies: Foe[]; }
export const SPECIAL: Special[] = [
  { kind: 'purple', name: "Violet Hollow", x: 94.9, y: 205.9, link: 40, area: 'meadow', theme: 'meadow', est: 272, enemies: [["peasant", 1.7, 1],["forager", 1.7, 1],["farmer", 1.7, 1],["archer", 1.7, 1],["peasant", 1.7, 1],["forager", 1.7, 1]] },
  { kind: 'purple', name: "Amethyst Glade", x: 55.1, y: 102.1, link: 94, area: 'forest', theme: 'forest', est: 964, enemies: [["farmer", 33.08, 1],["archer", 33.08, 1],["forager", 33.08, 1],["peasant", 33.08, 1],["farmer", 33.08, 1],["archer", 33.08, 1]] },
  { kind: 'purple', name: "Lilac Crossing", x: 140.1, y: 155.9, link: 150, area: 'hills', theme: 'goblin', est: 445, enemies: [["archer", 1.04, 1],["goblin", 1.04, 1],["werewolf", 1.04, 1],["farmer", 1.04, 1],["archer", 1.04, 1],["goblin", 1.04, 1]] },
  { kind: 'purple', name: "Plum Thicket", x: 48.5, y: 35, link: 210, area: 'forest', theme: 'forest', est: 593, enemies: [["frogman", 4.04, 1],["goblin", 4.04, 1],["archer", 4.04, 1],["peasant", 4.04, 1],["frogman", 4.04, 1],["goblin", 4.04, 1]] },
  { kind: 'purple', name: "Mauve Ridge", x: 229.3, y: 210.3, link: 270, area: 'beach', theme: 'beach', est: 753, enemies: [["archer", 13.43, 1],["wizard", 13.43, 1],["farmer", 13.43, 1],["apprentice", 13.43, 1],["archer", 13.43, 1],["wizard", 13.43, 1]] },
  { kind: 'purple', name: "Orchid Pass", x: 113.6, y: 8.6, link: 330, area: 'church', theme: 'church', est: 805, enemies: [["apprentice", 24.49, 1],["shellwarrior", 24.49, 1],["wizard", 24.49, 1],["goblin", 24.49, 1],["apprentice", 24.49, 1],["shellwarrior", 24.49, 1]] },
  { kind: 'purple', name: "Heather Knoll", x: 243, y: 66.5, link: 390, area: 'cemetery', theme: 'woods', est: 802, enemies: [["zombie", 24.49, 1],["shellwarrior", 24.49, 1],["skeleton", 24.49, 1],["wizard", 24.49, 1],["zombie", 24.49, 1],["shellwarrior", 24.49, 1]] },
  { kind: 'purple', name: "Iris Gully", x: 300.1, y: 137.1, link: 450, area: 'castle', theme: 'castlefield', est: 1097, enemies: [["zombie", 200.72, 1],["werewolf", 200.72, 1],["crossbowman", 200.72, 1],["shellwarrior", 200.72, 1],["zombie", 200.72, 1],["werewolf", 200.72, 1]] },
  { kind: 'purple', name: "Lavender Drift", x: 339.5, y: 122, link: 511, area: 'castle', theme: 'castlefield', est: 944, enemies: [["werewolf", 81.49, 1],["knight", 81.49, 1],["zombie", 81.49, 1],["guard", 81.49, 1],["werewolf", 81.49, 1],["knight", 81.49, 1]] },
  { kind: 'purple', name: "Wisteria Bend", x: 372.9, y: 69.9, link: 569, area: 'cemetery', theme: 'woods', est: 992, enemies: [["knight", 81.49, 1],["guard", 81.49, 1],["crossbowman", 81.49, 1],["angel", 81.49, 1],["knight", 81.49, 1],["guard", 81.49, 1]] },
  { kind: 'dark', name: "Shadow Throne", x: 144.9, y: 204.9, link: 120, area: 'farm', theme: 'farm', est: 583, enemies: [["farmer", 1.64, 1],["goblin", 1.64, 1],["forager", 1.64, 1],["peasant", 1.64, 1],["farmer", 1.64, 4],["goblin", 1.64, 1]] },
  { kind: 'dark', name: "Void Altar", x: 159.1, y: 94.9, link: 240, area: 'hills', theme: 'goblin', est: 832, enemies: [["goblin", 7.36, 1],["wizard", 7.36, 1],["werewolf", 7.36, 1],["peasant", 7.36, 1],["goblin", 7.36, 5],["wizard", 7.36, 1]] },
  { kind: 'dark', name: "Nightshade Pit", x: 218, y: 51.5, link: 359, area: 'church', theme: 'church', est: 1437, enemies: [["skeleton", 148.63, 1],["shellwarrior", 148.63, 1],["zombie", 148.63, 1],["werewolf", 148.63, 1],["skeleton", 148.63, 6],["shellwarrior", 148.63, 1]] },
  { kind: 'dark', name: "Umbral Keep", x: 293.7, y: 51.7, link: 480, area: 'cemetery', theme: 'woods', est: 1079, enemies: [["zombie", 60.34, 1],["skeleton", 60.34, 1],["werewolf", 60.34, 1],["knight", 60.34, 1],["zombie", 60.34, 4],["skeleton", 60.34, 1]] },
  { kind: 'dark', name: "Eclipse Crypt", x: 384.4, y: 75.3, link: 584, area: 'cemetery', theme: 'woods', est: 1290, enemies: [["knight", 366.1, 1],["werewolf", 366.1, 1],["zombie", 366.1, 1],["crossbowman", 366.1, 1],["knight", 366.1, 5],["werewolf", 366.1, 1]] },
  { kind: 'boat', name: "Little Rowboat", x: 308, y: 206, link: 479, area: 'beach', theme: 'boat', est: 388, enemies: [["pirate", 1.21, 1],["pirate", 1.21, 1],["pirate", 1.21, 1],["frogman", 1.21, 1]] },
  // one more purple level (the farm) and dark purple ones (meadow, forest, beach, castle fields): every area has both
  { kind: 'purple', name: "Mulberry Furrow", x: 153.5, y: 171, link: 134, area: 'farm', theme: 'farm', est: 442, enemies: [["archer", 0.9, 1],["werewolf", 0.9, 1],["goblin", 0.9, 1],["farmer", 0.9, 1],["archer", 0.9, 1],["werewolf", 0.9, 1]] },
  { kind: 'dark', name: "Blight Meadow", x: 42.5, y: 158, link: 35, area: 'meadow', theme: 'meadow', est: 362, enemies: [["peasant", 0.68, 1],["farmer", 0.68, 1],["forager", 0.68, 1],["goblin", 0.68, 1],["peasant", 0.68, 5],["farmer", 0.68, 1]] },
  { kind: 'dark', name: "Hollow Heart Wood", x: 75.5, y: 85, link: 127, area: 'forest', theme: 'forest', est: 578, enemies: [["farmer", 0.67, 1],["archer", 0.67, 1],["goblin", 0.67, 1],["werewolf", 0.67, 1],["farmer", 0.67, 6],["archer", 0.67, 1]] },
  { kind: 'dark', name: "Abyssal Shore", x: 272.5, y: 145, link: 401, area: 'beach', theme: 'beach', est: 1005, enemies: [["shellwarrior", 44.68, 1],["zombie", 44.68, 1],["skeleton", 44.68, 1],["pirate", 44.68, 1],["shellwarrior", 44.68, 4],["zombie", 44.68, 1]] },
  { kind: 'dark', name: "Fallen Keep", x: 352, y: 181.5, link: 539, area: 'castle', theme: 'castlefield', est: 1363, enemies: [["knight", 667.74, 1],["crossbowman", 667.74, 1],["zombie", 667.74, 1],["guard", 667.74, 1],["knight", 667.74, 5],["crossbowman", 667.74, 1]] },
  // two purple levels out on the open sea by the pirate ship (about 1.3x the ship's boss level), in the empty water
  { kind: 'dark', name: "Violet Tide", x: 358, y: 220, link: 517, area: 'beach', theme: 'island', est: 1200, enemies: [["pirate", 242.37, 1],["frogman", 242.37, 1],["shellwarrior", 242.37, 1],["pirate", 242.37, 1],["frogman", 242.37, 5],["shellwarrior", 242.37, 1]] },
  { kind: 'purple', name: "Amethyst Reef", x: 320, y: 220, link: 481, area: 'beach', theme: 'island', est: 908, enemies: [["pirate", 16.05, 1],["skeleton", 16.05, 1],["shellwarrior", 16.05, 1],["zombie", 16.05, 1],["pirate", 16.05, 1],["skeleton", 16.05, 1]] },
];
