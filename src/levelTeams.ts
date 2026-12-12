// Enemy team for every level, by level number: each fits its area of the map (Peasants and Farmers in the meadow,
// Farmers and raiding Werewolves on the farm, Goblins and Archers in the hills and forest, Apprentices and Wizards
// at the church, Shell Warriors and Zombies on the beach, the undead in the cemetery, the guard at the castle).
// [stat scale, ...enemy units] by level number on the first 131-level trail. Difficulty tags: node tools/level-rate.cjs --write
export const LEVEL_TEAMS: [number, ...string[]][] = [
  [1, 'peasant'], // Lv 1 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'forager'], // (was a copy of Lv 1) Lv 2 meadow: starting team wins 100%, random 6 units win 100%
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
/** Estimated Level Difficulty of every level (by level number), from a battle simulator: what level number it really plays like (the average of the starting-team, random-team and OP-team tests). Made by tools/level-est.cjs. */
export const LEVEL_EST: number[] = [3, 1, 1, 6, 4, 28, 12, 89, 7, 20, 5, 13, 29, 5, 36, 9, 203, 26, 7, 173, 50, 7, 24, 13, 16, 16, 21, 36, 85, 196, 23, 16, 39, 23, 81, 35, 52, 32, 83, 221, 86, 38, 31, 7, 195, 59, 66, 83, 76, 37, 72, 25, 63, 111, 199, 174, 259, 107, 111, 219, 190, 174, 91, 162, 83, 115, 13, 26, 74, 33, 46, 26, 109, 197, 99, 192, 59, 200, 62, 85, 75, 192, 111, 57, 216, 45, 30, 97, 30, 16, 78, 108, 30, 27, 196, 196, 121, 170, 216, 229, 48, 152, 97, 91, 195, 94, 130, 147, 121, 52, 223, 78, 162, 98, 117, 116, 167, 80, 87, 105, 110, 154, 42, 208, 111, 225, 128, 114, 210, 237, 190, 242, 81, 245, 33, 194, 163, 112, 91, 123, 133, 110, 221, 114, 207, 263, 118, 99, 286, 116, 163, 247, 168, 239, 237, 217, 106, 146, 149, 90, 116, 103, 205, 64, 188, 137, 29, 220, 232, 287, 248, 200, 221, 107, 223, 154, 107, 173, 182, 21, 234, 157, 303, 154, 219, 215, 139, 209, 208, 202, 176, 160, 317, 44, 198, 196, 170, 220, 214, 59, 225, 198, 194, 119, 193, 191, 214, 308, 198, 293];
/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */
export const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = ['Easy', 'Easy', 'Easy', 'Easy', 'Easy', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Easy', 'Medium', 'Medium', 'Easy', 'Medium', 'Easy', 'Hard', 'Medium', 'Easy', 'Hard', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Extreme', 'Medium', 'Extreme', 'Extreme', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Extreme', 'Extreme', 'Hard', 'Hard', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Hard', 'Hard', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Extreme', 'Medium', 'Extreme'];
/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */
export const LEVEL_RAND6: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 60, 100, 100, 85, 100, 100, 100, 100, 100, 100, 100, 100, 100, 86, 100, 100, 100, 100, 100, 100, 100, 100, 100, 24, 100, 100, 100, 100, 91, 100, 100, 100, 100, 100, 100, 100, 100, 100, 92, 99, 3, 100, 100, 9, 92, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 88, 100, 94, 100, 71, 100, 100, 100, 25, 100, 100, 56, 100, 100, 100, 100, 100, 100, 100, 100, 100, 85, 71, 100, 97, 56, 2, 100, 99, 100, 100, 44, 100, 100, 100, 100, 100, 25, 100, 98, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 55, 100, 16, 100, 100, 30, 9, 96, 0, 100, 0, 100, 95, 100, 100, 100, 100, 100, 100, 80, 100, 95, 1, 100, 100, 0, 100, 100, 0, 100, 8, 1, 39, 100, 100, 100, 100, 100, 100, 88, 100, 98, 100, 100, 87, 1, 0, 18, 59, 34, 100, 13, 100, 100, 98, 99, 100, 0, 100, 0, 100, 35, 70, 100, 85, 86, 100, 100, 100, 0, 100, 98, 92, 100, 50, 62, 100, 44, 94, 96, 100, 92, 98, 76, 0, 93, 0];
/** The random and OP 6-unit test teams. Made by tools/level-est.cjs. */
export const EST_TEAMS: string[][] = [["shellwarrior","apprentice","werewolf","king","archer","goblin"],["knight","king","wizard","knight","king","angel"]];
/** Each test's curve from yardstick to level number (starting team, random team, OP team), for the Estimated Team Power. Made by tools/level-est.cjs. */
export const EST_CURVES: { x: number[]; v: number[]; slope: number }[] = [{"x":[2,4.5,9.25,13,15.5,21.75,27,32.22,38,42.33,50,54,65.08,83.95,102.73,117,129,139,155.32,174.64,181.5,191.69,203.5,208],"v":[-0.9128,-0.53,-0.1545,-0.1531,0.0681,0.1567,0.1722,0.4816,0.6159,0.6237,0.6522,0.7429,0.7781,0.852,1.0989,1.1239,1.2218,1.259,1.3376,1.3513,1.413,1.5137,1.5192,1.7377],"slope":0.01158},{"x":[2,4.5,8,10.5,12,13.5,21.09,32.8,41.6,49,53,75.94,109.36,145.64,174.64,192.73,206.75],"v":[-2.5058,-2.0834,-1.7156,-1.6573,-1.5191,-1.4874,-1.3197,-0.9028,-0.8552,-0.7531,-0.7104,-0.6636,-0.3794,-0.3082,-0.2543,-0.1852,-0.1479],"slope":0.005},{"x":[2,4.5,8,10.5,12,13.5,21.09,31,39.88,49,75.24,109.36,145.64,174.64,193.79,208],"v":[-2.7815,-2.4307,-2.0281,-1.9732,-1.8401,-1.7855,-1.597,-1.1784,-1.0734,-0.9611,-0.8762,-0.578,-0.4948,-0.4887,-0.3377,-0.2294],"slope":0.00777}];
/** Health scale on top of each level's team (by level number), so ordinary levels play like their number. Made by tools/level-tune.cjs. */
export const LEVEL_K: number[] = [];
/** Which candidate team each level in the gaps uses (by its spot "x,y"), picked in the battle simulator so it plays like its number. Made by tools/gap-teams.cjs. */
export const GAP_PICK: Record<string, number> = {};
