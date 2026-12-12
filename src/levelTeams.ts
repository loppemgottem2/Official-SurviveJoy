// Enemy team for every level, by level number: each fits its area of the map (Peasants and Farmers in the meadow,
// Farmers and raiding Werewolves on the farm, Goblins and Archers in the hills and forest, Apprentices and Wizards
// at the church, Shell Warriors and Zombies on the beach, the undead in the cemetery, the guard at the castle).
// [stat scale, ...enemy units] by level number on the first 131-level trail. Difficulty tags: node tools/level-rate.cjs --write
export const LEVEL_TEAMS: [number, ...string[]][] = [
  [1, 'peasant'], // Lv 1 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'archer'], // (was a copy of Lv 1) Lv 2 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant'], // Lv 3 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'farmer'], // Lv 4 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant'], // Lv 5 meadow: starting team wins 85%, random 6 units win 100%
  [1, 'peasant', 'farmer'], // Lv 6 meadow: starting team wins 97%, random 6 units win 100%
  [1, 'farmer', 'farmer'], // Lv 7 meadow: starting team wins 53%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'farmer'], // Lv 8 forest: starting team wins 50%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant', 'peasant'], // Lv 9 meadow: starting team wins 8%, random 6 units win 100%
  [1, 'goblin'], // Lv 10 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'goblin', 'peasant'], // Lv 11 meadow: starting team wins 92%, random 6 units win 100%
  [1, 'peasant', 'forager'], // Lv 12 forest: starting team wins 100%, random 6 units win 100%
  [1, 'forager', 'peasant', 'forager'], // Lv 13 forest: starting team wins 98%, random 6 units win 100%
  [1, 'peasant', 'archer'], // Lv 14 forest: starting team wins 92%, random 6 units win 100%
  [1, 'goblin', 'peasant', 'peasant'], // Lv 15 meadow: starting team wins 37%, random 6 units win 100%
  [1, 'farmer', 'goblin'], // Lv 16 meadow: starting team wins 38%, random 6 units win 100%
  [1, 'peasant', 'farmer', 'farmer'], // Lv 17 meadow: starting team wins 9%, random 6 units win 100%
  [1, 'archer', 'archer'], // Lv 18 forest: starting team wins 33%, random 6 units win 100%
  [1, 'goblin', 'forager', 'archer'], // Lv 19 forest: starting team wins 8%, random 6 units win 100%
  [1, 'archer', 'goblin', 'peasant'], // Lv 20 forest: starting team wins 4%, random 6 units win 100%
  [1, 'peasant', 'forager', 'archer', 'archer'], // Lv 21 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'archer', 'goblin'], // Lv 22 hills: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'peasant', 'peasant'], // Lv 23 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'archer', 'archer', 'forager'], // Lv 24 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'peasant', 'goblin'], // Lv 25 forest: starting team wins 0%, random 6 units win 100%
  [1, 'archer', 'skeleton', 'archer', 'archer'], // Lv 26 hills: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'archer', 'goblin', 'goblin'], // Lv 27 hills: starting team wins 0%, random 6 units win 100%
  [1, 'archer', 'archer', 'goblin', 'goblin'], // Lv 28 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'peasant'], // Lv 29 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'forager', 'archer', 'forager', 'archer'], // Lv 30 forest: starting team wins 0%, random 6 units win 100%
  [1, 'archer', 'archer', 'archer', 'archer', 'archer'], // Lv 31 forest: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'archer', 'goblin', 'goblin'], // Lv 32 hills: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'goblin'], // Lv 33 hills: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 34 forest: starting team wins 0%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'apprentice'], // Lv 35 church: starting team wins 48%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'peasant', 'peasant'], // Lv 36 church: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'archer', 'archer'], // Lv 37 hills: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice'], // Lv 38 church: starting team wins 0%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant', 'apprentice', 'apprentice'], // Lv 39 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 40 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'peasant', 'peasant'], // Lv 41 church: starting team wins 17%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'goblin', 'goblin', 'archer'], // Lv 42 hills: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 43 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'apprentice', 'apprentice', 'peasant'], // Lv 44 church: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin'], // Lv 45 hills: starting team wins 0%, random 6 units win 98%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 46 church: starting team wins 0%, random 6 units win 99%
  [1, 'wizard', 'wizard', 'peasant', 'peasant'], // Lv 47 church: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'goblin', 'goblin', 'archer', 'archer'], // Lv 48 hills: starting team wins 0%, random 6 units win 99%
  [1, 'wizard', 'apprentice', 'apprentice', 'apprentice', 'peasant'], // Lv 49 church: starting team wins 0%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'skeleton', 'archer', 'archer', 'archer'], // Lv 50 hills: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'werewolf', 'goblin', 'goblin', 'goblin'], // Lv 51 hills: starting team wins 0%, random 6 units win 98%
  [1, 'angel', 'peasant', 'peasant', 'peasant'], // Lv 52 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'wizard', 'apprentice', 'apprentice', 'apprentice'], // Lv 53 church: starting team wins 0%, random 6 units win 100%
  [1, 'archer', 'archer', 'archer', 'archer', 'archer', 'archer'], // Lv 54 hills: starting team wins 0%, random 6 units win 98%
  [1, 'farmer', 'farmer', 'farmer'], // Lv 55 farm: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'peasant', 'peasant', 'forager', 'archer'], // Lv 56 farm: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'wizard', 'wizard', 'wizard', 'apprentice', 'apprentice'], // Lv 57 church: starting team wins 0%, random 6 units win 90%
  [1, 'werewolf', 'werewolf', 'goblin', 'goblin', 'archer', 'archer'], // Lv 58 hills: starting team wins 0%, random 6 units win 88%
  [1, 'angel', 'apprentice', 'apprentice', 'apprentice', 'wizard'], // Lv 59 church: starting team wins 0%, random 6 units win 95%
  [1, 'angel', 'wizard', 'wizard', 'wizard', 'apprentice', 'apprentice'], // Lv 60 church: starting team wins 0%, random 6 units win 56%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'werewolf', 'werewolf'], // Lv 61 hills: starting team wins 0%, random 6 units win 91%
  [1, 'skeleton', 'skeleton', 'skeleton', 'zombie', 'zombie', 'zombie'], // Lv 62 cemetery: starting team wins 0%, random 6 units win 98%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'farmer', 'farmer'], // Lv 63 farm: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'archer', 'archer'], // Lv 64 farm: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'farmer', 'farmer', 'farmer', 'farmer'], // Lv 65 farm: starting team wins 0%, random 6 units win 100%
  [1, 'forager', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'crossbowman'], // Lv 66 beach: starting team wins 0%, random 6 units win 98%
  [1, 'zombie', 'zombie', 'zombie', 'skeleton', 'skeleton', 'apprentice'], // Lv 67 cemetery: starting team wins 0%, random 6 units win 96%
  [1, 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer', 'archer'], // Lv 68 hills: starting team wins 0%, random 6 units win 78%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'goblin', 'goblin'], // Lv 69 hills: starting team wins 0%, random 6 units win 77%
  [1, 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton'], // Lv 70 cemetery: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'farmer', 'archer', 'archer', 'archer'], // Lv 71 farm: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'farmer', 'farmer'], // Lv 72 farm: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'werewolf', 'werewolf'], // Lv 73 farm: starting team wins 0%, random 6 units win 95%
  [1, 'archer', 'archer', 'archer', 'archer', 'farmer', 'farmer'], // Lv 74 farm: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 75 beach: starting team wins 0%, random 6 units win 100%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'zombie'], // Lv 76 beach: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'werewolf', 'zombie', 'zombie', 'skeleton', 'skeleton'], // Lv 77 cemetery: starting team wins 0%, random 6 units win 95%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'wizard'], // Lv 78 cemetery: starting team wins 0%, random 6 units win 88%
  [1, 'zombie', 'shellwarrior', 'shellwarrior', 'zombie', 'shellwarrior', 'forager'], // Lv 79 beach: starting team wins 0%, random 6 units win 99%
  [1, 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'werewolf', 'werewolf'], // Lv 80 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 81 beach: starting team wins 0%, random 6 units win 100%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 82 cemetery: starting team wins 0%, random 6 units win 83%
  [1, 'werewolf', 'werewolf', 'werewolf', 'farmer', 'farmer', 'farmer'], // Lv 83 farm: starting team wins 0%, random 6 units win 89%
  [1, 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer'], // Lv 84 farm: starting team wins 0%, random 6 units win 95%
  [1, 'archer', 'archer', 'archer', 'archer', 'werewolf', 'werewolf'], // Lv 85 farm: starting team wins 0%, random 6 units win 87%
  [1, 'farmer', 'farmer', 'archer', 'archer', 'werewolf', 'werewolf'], // Lv 86 farm: starting team wins 0%, random 6 units win 92%
  [1, 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie', 'zombie', 'crossbowman'], // Lv 87 beach: starting team wins 0%, random 6 units win 95%
  [1, 'crossbowman', 'shellwarrior', 'shellwarrior', 'zombie', 'crossbowman', 'forager'], // Lv 88 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'zombie', 'shellwarrior', 'shellwarrior', 'skeleton'], // Lv 89 beach: starting team wins 0%, random 6 units win 97%
  [1, 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie', 'zombie'], // Lv 90 cemetery: starting team wins 0%, random 6 units win 80%
  [1, 'guard', 'guard', 'guard', 'archer', 'archer'], // Lv 91 castle: starting team wins 0%, random 6 units win 98%
  [1, 'guard', 'guard', 'crossbowman', 'crossbowman', 'archer'], // Lv 92 castle: starting team wins 0%, random 6 units win 96%
  [1, 'knight', 'guard', 'guard', 'archer', 'archer'], // Lv 93 castle: starting team wins 0%, random 6 units win 93%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'forager'], // Lv 94 farm: starting team wins 0%, random 6 units win 89%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer'], // Lv 95 farm: starting team wins 0%, random 6 units win 71%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'archer'], // Lv 96 farm: starting team wins 0%, random 6 units win 69%
  [1, 'skeleton', 'skeleton', 'skeleton', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 97 beach: starting team wins 0%, random 6 units win 100%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'zombie', 'forager'], // Lv 98 beach: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 99 beach: starting team wins 0%, random 6 units win 93%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'crossbowman', 'zombie'], // Lv 100 beach: starting team wins 0%, random 6 units win 95%
  [1, 'wizard', 'zombie', 'zombie', 'zombie', 'zombie', 'skeleton'], // Lv 101 cemetery: starting team wins 0%, random 6 units win 79%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'zombie'], // Lv 102 beach: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie'], // Lv 103 cemetery: starting team wins 0%, random 6 units win 78%
  [1, 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'], // Lv 104 castle: starting team wins 0%, random 6 units win 75%
  [1, 'knight', 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton'], // Lv 105 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'guard', 'guard'], // Lv 106 castle: starting team wins 0%, random 6 units win 63%
  [1, 'knight', 'knight', 'guard', 'guard', 'crossbowman'], // Lv 107 castle: starting team wins 0%, random 6 units win 62%
  [1, 'crossbowman', 'crossbowman', 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie'], // Lv 108 beach: starting team wins 0%, random 6 units win 93%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'wizard'], // Lv 109 cemetery: starting team wins 0%, random 6 units win 51%
  [1, 'crossbowman', 'crossbowman', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 110 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'knight'], // Lv 111 cemetery: starting team wins 0%, random 6 units win 76%
  [1, 'crossbowman', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'forager'], // Lv 112 beach: starting team wins 0%, random 6 units win 99%
  [1, 'knight', 'knight', 'knight', 'archer', 'archer', 'archer'], // Lv 113 castle: starting team wins 0%, random 6 units win 41%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman'], // Lv 114 castle: starting team wins 0%, random 6 units win 51%
  [1, 'wizard', 'wizard', 'zombie', 'zombie', 'skeleton', 'skeleton'], // Lv 115 cemetery: starting team wins 0%, random 6 units win 88%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 116 cemetery: starting team wins 0%, random 6 units win 69%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'zombie', 'zombie'], // Lv 117 beach: starting team wins 0%, random 6 units win 78%
  [1, 'knight', 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie'], // Lv 118 cemetery: starting team wins 0%, random 6 units win 69%
  [1, 'knight', 'knight', 'knight', 'crossbowman', 'crossbowman', 'crossbowman'], // Lv 119 castle: starting team wins 0%, random 6 units win 9%
  [1, 'knight', 'knight', 'guard', 'guard', 'crossbowman', 'crossbowman'], // Lv 120 castle: starting team wins 0%, random 6 units win 22%
  [1, 'knight', 'knight', 'knight', 'knight', 'archer', 'archer'], // Lv 121 castle: starting team wins 0%, random 6 units win 21%
  [1, 'knight', 'knight', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 122 cemetery: starting team wins 0%, random 6 units win 62%
  [1, 'angel', 'knight', 'knight', 'crossbowman', 'crossbowman', 'guard'], // Lv 123 castle: starting team wins 0%, random 6 units win 13%
  [1, 'knight', 'knight', 'knight', 'knight', 'knight', 'crossbowman'], // Lv 124 castle: starting team wins 0%, random 6 units win 4%
  [1, 'king', 'angel', 'knight', 'knight', 'knight', 'knight'], // Lv 125 castle: starting team wins 0%, random 6 units win 6%
  [1, 'king', 'guard', 'guard', 'guard', 'knight', 'knight'], // Lv 126 castle: starting team wins 0%, random 6 units win 22%
  [1, 'knight', 'knight', 'knight', 'guard', 'guard', 'guard'], // Lv 127 castle: starting team wins 0%, random 6 units win 19%
  [1, 'wizard', 'wizard', 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 128 cemetery: starting team wins 0%, random 6 units win 39%
  [1, 'angel', 'knight', 'knight', 'knight', 'crossbowman', 'crossbowman'], // Lv 129 castle: starting team wins 0%, random 6 units win 8%
  [1, 'knight', 'knight', 'knight', 'knight', 'angel', 'crossbowman'], // Lv 130 castle: starting team wins 0%, random 6 units win 7%
  [1, 'knight', 'knight', 'knight', 'knight', 'knight', 'knight'], // Lv 131 castle: starting team wins 0%, random 6 units win 4%
];
/** How often the starting team (one Peasant, one Archer) wins each level (0-100), by level number. Made by tools/level-rate.cjs. */
export const LEVEL_START: number[] = [100, 100, 100, 100, 85, 97, 53, 50, 8, 100, 92, 100, 98, 92, 37, 38, 9, 33, 8, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 48, 0, 0, 0, 0, 0, 17, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** How often a random 6-unit team (any units) wins each level (0-100), by level number. */
export const LEVEL_RANDOM: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 98, 99, 100, 99, 100, 100, 98, 100, 100, 98, 100, 100, 90, 88, 95, 56, 91, 98, 100, 100, 100, 98, 96, 78, 77, 100, 99, 100, 95, 99, 100, 100, 95, 88, 99, 99, 100, 83, 89, 95, 87, 92, 95, 99, 97, 80, 98, 96, 93, 89, 71, 69, 100, 99, 93, 95, 79, 99, 78, 75, 99, 63, 62, 93, 51, 99, 76, 99, 41, 51, 88, 69, 78, 69, 9, 22, 21, 62, 13, 4, 6, 22, 19, 39, 8, 7, 4];
/** Health scale on top of each level's team (by level number), so ordinary levels play like their number. Made by tools/level-tune.cjs. */
export const LEVEL_K: number[] = [];
/** Which candidate team each level in the gaps uses (by its spot "x,y"), picked in the battle simulator so it plays like its number. Made by tools/gap-teams.cjs. */
export const GAP_PICK: Record<string, number> = {"9,212":2,"47,206":1,"59,212":0,"31,180":5,"55,182":8,"17,150":7,"41,150":2,"67,174":1,"53,152":9,"63,160":5,"81,184":6,"29,146":8,"81,198":6,"55,130":0,"41,120":7,"89,174":0,"77,146":2,"101,208":3,"9,106":4,"87,154":6,"77,128":5,"107,186":4,"55,102":6,"67,108":0,"113,200":2,"101,142":2,"79,98":8,"137,196":3,"39,108":1,"9,94":2,"29,100":1,"9,80":0,"33,82":9,"53,86":2,"77,84":4,"95,104":9,"87,76":6,"101,82":3,"129,118":0,"155,172":1,"33,68":7,"57,74":4,"45,58":5,"71,56":6,"107,96":6,"85,62":5,"67,38":2,"129,130":9,"133,104":5,"131,92":2,"151,146":0,"157,82":2,"15,24":6,"49,36":8,"27,10":0,"45,10":4,"67,10":6,"125,56":6,"145,76":1,"145,60":1,"177,152":5,"173,80":4,"9,40":3,"21,36":3,"9,10":1,"87,28":9,"95,18":8,"125,28":0,"147,48":6,"173,112":3,"155,24":8,"167,50":0,"183,120":2,"179,94":4,"179,62":3,"195,120":0,"201,140":9,"207,64":7,"211,84":1,"15,52":4,"145,34":1,"145,10":9,"159,10":9,"193,56":6,"197,90":5,"213,38":2,"219,138":4,"217,116":4,"125,10":6,"211,10":6,"221,22":3,"223,150":6,"223,102":1,"237,24":6,"235,56":3,"233,78":9,"243,142":2,"245,100":2,"247,130":5,"267,58":4,"267,110":2,"247,12":9,"243,40":5,"265,26":4,"263,186":2,"263,40":4,"257,162":2,"277,20":9,"257,148":7,"271,176":2,"279,54":0,"271,84":8,"267,124":3,"285,180":9,"295,46":7,"277,144":8,"293,170":5,"291,114":5,"291,128":5,"265,10":0,"289,10":1,"303,14":1,"295,28":3,"323,28":4,"303,194":9,"277,102":7,"285,84":8,"323,40":0,"311,184":8,"297,88":0,"307,172":2,"345,10":5,"349,36":3,"329,50":0,"331,188":7,"305,98":6,"321,78":5,"307,110":4,"355,178":3,"315,120":2,"325,142":5,"327,116":4,"337,126":2,"331,18":6,"359,10":2,"377,10":5,"351,22":4,"379,24":7,"311,84":3,"317,94":0,"353,76":6,"321,158":9,"331,164":4,"343,160":9,"331,104":7,"337,138":8,"391,10":2,"391,28":5,"361,42":1,"357,64":0,"377,78":1,"387,148":5,"391,54":0};
/** Estimated Level Difficulty of every level (by level number), from a battle simulator: what level number it really plays like (the average of the starting-team, random-team and OP-team tests). Made by tools/level-est.cjs. */
export const LEVEL_EST: number[] = [1, 34, 32, 3, 35, 2, 20, 6, 195, 4, 18, 38, 57, 37, 2, 16, 40, 7, 7, 20, 33, 29, 3, 40, 4, 362, 41, 37, 390, 52, 34, 4, 142, 36, 39, 36, 7, 12, 11, 15, 41, 152, 338, 353, 78, 36, 42, 300, 26, 52, 34, 271, 48, 148, 155, 67, 42, 69, 7, 42, 148, 387, 79, 80, 78, 56, 48, 36, 40, 102, 38, 76, 181, 135, 36, 205, 125, 103, 126, 28, 137, 213, 53, 444, 261, 209, 382, 347, 248, 433, 232, 344, 328, 41, 51, 185, 60, 292, 6, 30, 216, 42, 258, 16, 61, 29, 249, 365, 349, 319, 86, 358, 215, 342, 116, 122, 292, 151, 54, 38, 451, 109, 38, 10, 319, 91, 133, 314, 37, 117, 352, 364, 325, 367, 396, 64, 76, 117, 115, 138, 2, 162, 321, 169, 51, 82, 284, 145, 141, 248, 362, 4, 389, 104, 99, 213, 113, 265, 300, 328, 33, 207, 33, 196, 158, 106, 178, 249, 286, 157, 339, 45, 56, 124, 367, 291, 397, 314, 298, 371, 414, 347, 413, 301, 36, 273, 289, 309, 275, 343, 168, 301, 295, 40, 179, 353, 293, 307, 307, 317, 281, 397, 298, 379, 465, 12, 306, 230, 7, 34, 324, 33, 6, 386, 60, 34, 196, 140, 299, 199, 68, 279, 3, 361, 406, 36, 379, 243, 320, 322, 322, 169, 334, 84, 302, 242, 323, 314, 36, 328, 317, 262, 11, 211, 244, 142, 405, 494, 57, 116, 93, 386, 271, 390, 127, 325, 229, 342, 325, 402, 53, 348, 346, 328, 332, 385, 37, 319, 18, 384, 379, 48, 373, 328, 347, 345, 329, 59, 551, 52, 358, 200, 70, 36, 334, 350, 390, 376, 349, 384, 402, 6, 272, 198, 41, 367, 362, 224, 355, 54, 2, 392, 259, 494, 351, 24, 82, 369, 108, 510];
/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */
export const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = ['Easy', 'Medium', 'Medium', 'Easy', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Easy', 'Hard', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Easy', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Hard', 'Extreme', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Extreme', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Hard', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Hard', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme'];
/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */
export const LEVEL_RAND6: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 63, 100, 100, 2, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 97, 89, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 24, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 4, 100, 100, 9, 93, 100, 0, 100, 91, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 90, 95, 100, 100, 71, 100, 94, 100, 100, 100, 100, 100, 100, 4, 100, 100, 100, 100, 100, 100, 100, 100, 100, 89, 72, 96, 74, 2, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 70, 100, 26, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 99, 100, 100, 100, 61, 100, 20, 100, 100, 27, 9, 97, 1, 100, 100, 100, 100, 100, 100, 98, 100, 100, 100, 100, 100, 92, 100, 100, 100, 100, 100, 75, 100, 95, 1, 100, 100, 100, 100, 100, 100, 100, 100, 34, 100, 100, 100, 100, 100, 100, 100, 100, 100, 83, 0, 100, 34, 100, 100, 100, 99, 100, 99, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 3, 0, 100, 100, 100, 30, 100, 13, 100, 100, 100, 99, 100, 0, 100, 93, 90, 100, 100, 73, 100, 100, 100, 85, 86, 100, 100, 100, 99, 97, 100, 100, 0, 100, 84, 100, 100, 100, 100, 98, 51, 63, 98, 8, 40, 100, 100, 100, 100, 93, 96, 100, 93, 100, 100, 77, 100, 0, 100, 100, 100, 92, 100, 0];
/** The random and OP 6-unit test teams. Made by tools/level-est.cjs. */
export const EST_TEAMS: string[][] = [["shellwarrior","apprentice","werewolf","king","archer","goblin"],["knight","king","wizard","knight","king","angel"]];
/** Each test's curve from yardstick to level number (starting team, random team, OP team), for the Estimated Team Power. Made by tools/level-est.cjs. */
export const EST_CURVES: { x: number[]; v: number[]; slope: number }[] = [{"x":[1,4,8.33,13,20.5,33.54,41,51.24,68,79,82.5,95.68,130.71,163,198.91,237.11,279.02,308.5],"v":[-1.0436,-0.0742,-0.0256,0.0979,0.1064,0.3572,0.4841,0.6186,0.6247,0.6443,0.7224,0.7651,0.8894,0.9675,1.0511,1.1165,1.1776,1.2952],"slope":0.005},{"x":[1,5.63,11,17.91,24.5,33.54,41,51.24,70.21,81,82.5,95.68,119,141.86,160,170.5,198.91,237.11,279.02,308.5],"v":[-2.6122,-1.4632,-1.347,-1.3422,-1.2774,-1.0747,-0.8068,-0.7975,-0.7114,-0.7055,-0.7052,-0.6503,-0.6222,-0.622,-0.5668,-0.5613,-0.4996,-0.4781,-0.4709,-0.4366],"slope":0.005},{"x":[1,5.63,13.6,20,24.5,33.54,41,51.24,70.21,102.19,138.67,159.5,170,213.44,279.02,308.5],"v":[-2.8143,-1.7939,-1.6758,-1.6558,-1.5389,-1.3677,-1.1608,-1.0253,-0.9236,-0.8476,-0.7939,-0.7882,-0.7582,-0.6811,-0.6547,-0.5764],"slope":0.005}];
