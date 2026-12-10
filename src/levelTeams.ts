// Enemy team for every level, by level number: each fits its area of the map (Peasants and Farmers in the meadow,
// Farmers and raiding Werewolves on the farm, Goblins and Archers in the hills and forest, Apprentices and Wizards
// at the church, Shell Warriors and Zombies on the beach, the undead in the cemetery, the guard at the castle).
// [stat scale, ...enemy units] by level number (1-131). Difficulty tags: node tools/level-rate.cjs --write
export const LEVEL_TEAMS: [number, ...string[]][] = [
  [1, 'peasant'], // Lv 1 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant'], // Lv 2 meadow: starting team wins 100%, random 6 units win 100%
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
export const LEVEL_EST: number[] = [1, 2, 4, 3, 161, 6, 14, 15, 19, 4, 11, 3, 8, 7, 16, 15, 19, 16, 19, 20, 21, 22, 23, 172, 25, 29, 39, 39, 46, 32, 55, 52, 220, 62, 16, 22, 51, 22, 25, 35, 18, 45, 54, 28, 201, 66, 25, 62, 132, 56, 70, 29, 59, 67, 21, 100, 94, 106, 90, 116, 104, 76, 61, 127, 58, 71, 85, 113, 113, 61, 61, 53, 92, 62, 27, 58, 93, 103, 63, 68, 59, 110, 107, 86, 107, 101, 85, 151, 79, 112, 65, 75, 90, 109, 116, 118, 56, 69, 96, 85, 200, 69, 113, 113, 68, 116, 118, 226, 119, 65, 113, 65, 120, 264, 105, 117, 112, 118, 129, 122, 123, 118, 126, 133, 130, 123, 124, 120, 129, 130, 226];
/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */
export const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = ['Easy', 'Easy', 'Easy', 'Easy', 'Extreme', 'Easy', 'Medium', 'Medium', 'Medium', 'Easy', 'Easy', 'Easy', 'Easy', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Extreme', 'Hard', 'Medium', 'Hard', 'Medium', 'Hard', 'Extreme', 'Medium', 'Hard', 'Medium', 'Hard', 'Hard', 'Hard', 'Hard', 'Hard', 'Hard', 'Extreme', 'Hard', 'Hard', 'Hard', 'Hard', 'Hard', 'Hard', 'Extreme'];
/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */
export const LEVEL_RAND6: number[] = [100, 100, 100, 100, 0, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 0, 100, 100, 100, 100, 100, 100, 100, 100, 0, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 0, 100, 100, 100, 0, 100, 100, 100, 100, 100, 100, 99, 100, 99, 99, 53, 99, 100, 100, 5, 100, 100, 100, 90, 93, 100, 100, 100, 100, 100, 100, 100, 100, 99, 100, 100, 100, 94, 99, 100, 98, 100, 100, 0, 100, 93, 100, 100, 99, 99, 79, 78, 100, 100, 100, 100, 0, 100, 90, 90, 100, 71, 65, 0, 35, 100, 88, 100, 29, 0, 98, 77, 91, 77, 0, 4, 5, 62, 1, 0, 0, 6, 4, 12, 0, 0, 0];
/** The random and OP 6-unit test teams. Made by tools/level-est.cjs. */
export const EST_TEAMS: string[][] = [["shellwarrior","apprentice","werewolf","king","archer","goblin"],["knight","king","wizard","knight","king","angel"]];
/** Each test's curve from yardstick to level number (starting team, random team, OP team), for the Estimated Team Power. Made by tools/level-est.cjs. */
export const EST_CURVES: { x: number[]; v: number[]; slope: number }[] = [{"x":[1.5,3.5,6,10.5,15.5,17.5,19,20,21,22.5,25,33.53,43,46.5,51.86,69.21,91.74,104,109.17,115.25,118,120.5,125.5,129,130],"v":[-1.0439,-0.5236,-0.274,-0.2011,0.0385,0.124,0.1795,0.2009,0.3528,0.4169,0.5817,0.6102,0.6971,0.7319,0.8615,1.1033,1.2234,1.2812,1.3099,1.3817,1.3886,1.6158,1.6549,1.7267,1.728],"slope":0.01319},{"x":[1,2,3.5,6,10.5,15.5,17.5,19,20,21,22,23,25,26,34.07,43,46.5,51.86,69.21,91.74,104,109.17,115.25,118,120.5,125.5,129,130],"v":[-2.3437,-2.3431,-1.9305,-1.6418,-1.5936,-1.3778,-1.3003,-1.2267,-1.2054,-1.0797,-1.0443,-1.007,-0.8672,-0.8361,-0.8096,-0.6717,-0.6042,-0.575,-0.3308,-0.2378,-0.191,-0.1507,-0.0645,-0.0475,0.1223,0.1799,0.2314,0.2534],"slope":0.01284},{"x":[1,2,3.5,6,10.5,15.5,17.5,19,20,21,22,23,25,26,34.07,42,43.5,46.5,51.86,66.63,79,87.45,97.63,104,109.17,115.25,118,120.5,125.5,129,130],"v":[-2.7734,-2.7728,-2.3138,-2.008,-1.9809,-1.7535,-1.6903,-1.6235,-1.5789,-1.4684,-1.4074,-1.3873,-1.2701,-1.2249,-1.1825,-1.029,-1.0131,-0.9561,-0.9518,-0.701,-0.6783,-0.6158,-0.602,-0.5515,-0.5237,-0.4328,-0.4046,-0.2693,-0.2003,-0.1531,-0.1299],"slope":0.01458}];
