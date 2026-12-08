// Enemy team for every level, by level number: each fits its area of the map (Peasants and Farmers in the meadow,
// Farmers and raiding Werewolves on the farm, Goblins and Archers in the hills and forest, Apprentices and Wizards
// at the church, Shell Warriors and Zombies on the beach, the undead in the cemetery, the guard at the castle).
// [stat scale, ...enemy units] by level number (1-131). Difficulty tags: node tools/level-rate.cjs --write
export const LEVEL_TEAMS: [number, ...string[]][] = [
  [1, 'peasant'], // Lv 1 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant'], // Lv 2 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant'], // Lv 3 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'farmer'], // Lv 4 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant'], // Lv 5 meadow: starting team wins 81%, random 6 units win 100%
  [1, 'peasant', 'farmer'], // Lv 6 meadow: starting team wins 96%, random 6 units win 100%
  [1, 'farmer', 'farmer'], // Lv 7 meadow: starting team wins 51%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'farmer'], // Lv 8 forest: starting team wins 47%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant', 'peasant'], // Lv 9 meadow: starting team wins 5%, random 6 units win 100%
  [1, 'goblin'], // Lv 10 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'goblin', 'peasant'], // Lv 11 meadow: starting team wins 90%, random 6 units win 100%
  [1, 'peasant', 'forager'], // Lv 12 forest: starting team wins 100%, random 6 units win 100%
  [1, 'forager', 'peasant', 'forager'], // Lv 13 forest: starting team wins 98%, random 6 units win 100%
  [1, 'peasant', 'archer'], // Lv 14 forest: starting team wins 92%, random 6 units win 100%
  [1, 'goblin', 'peasant', 'peasant'], // Lv 15 meadow: starting team wins 31%, random 6 units win 100%
  [1, 'farmer', 'goblin'], // Lv 16 meadow: starting team wins 36%, random 6 units win 100%
  [1, 'peasant', 'farmer', 'farmer'], // Lv 17 meadow: starting team wins 8%, random 6 units win 100%
  [1, 'archer', 'archer'], // Lv 18 forest: starting team wins 34%, random 6 units win 100%
  [1, 'goblin', 'forager', 'archer'], // Lv 19 forest: starting team wins 6%, random 6 units win 100%
  [1, 'archer', 'goblin', 'peasant'], // Lv 20 forest: starting team wins 3%, random 6 units win 100%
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
  [1, 'peasant', 'peasant', 'apprentice'], // Lv 35 church: starting team wins 47%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'peasant', 'peasant'], // Lv 36 church: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'archer', 'archer'], // Lv 37 hills: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice'], // Lv 38 church: starting team wins 0%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant', 'apprentice', 'apprentice'], // Lv 39 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 40 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'peasant', 'peasant'], // Lv 41 church: starting team wins 13%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'goblin', 'goblin', 'archer'], // Lv 42 hills: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 43 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'apprentice', 'apprentice', 'peasant'], // Lv 44 church: starting team wins 0%, random 6 units win 100%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'goblin', 'goblin'], // Lv 45 hills: starting team wins 0%, random 6 units win 97%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 46 church: starting team wins 0%, random 6 units win 98%
  [1, 'wizard', 'wizard', 'peasant', 'peasant'], // Lv 47 church: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'goblin', 'goblin', 'archer', 'archer'], // Lv 48 hills: starting team wins 0%, random 6 units win 99%
  [1, 'wizard', 'apprentice', 'apprentice', 'apprentice', 'peasant'], // Lv 49 church: starting team wins 0%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'skeleton', 'archer', 'archer', 'archer'], // Lv 50 hills: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'werewolf', 'goblin', 'goblin', 'goblin'], // Lv 51 hills: starting team wins 0%, random 6 units win 98%
  [1, 'angel', 'peasant', 'peasant', 'peasant'], // Lv 52 church: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'wizard', 'apprentice', 'apprentice', 'apprentice'], // Lv 53 church: starting team wins 0%, random 6 units win 99%
  [1, 'archer', 'archer', 'archer', 'archer', 'archer', 'archer'], // Lv 54 hills: starting team wins 0%, random 6 units win 98%
  [1, 'farmer', 'farmer', 'farmer'], // Lv 55 farm: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'peasant', 'peasant', 'forager', 'archer'], // Lv 56 farm: starting team wins 0%, random 6 units win 100%
  [1, 'wizard', 'wizard', 'wizard', 'wizard', 'apprentice', 'apprentice'], // Lv 57 church: starting team wins 0%, random 6 units win 86%
  [1, 'werewolf', 'werewolf', 'goblin', 'goblin', 'archer', 'archer'], // Lv 58 hills: starting team wins 0%, random 6 units win 87%
  [1, 'angel', 'apprentice', 'apprentice', 'apprentice', 'wizard'], // Lv 59 church: starting team wins 0%, random 6 units win 98%
  [1, 'angel', 'wizard', 'wizard', 'wizard', 'apprentice', 'apprentice'], // Lv 60 church: starting team wins 0%, random 6 units win 69%
  [1, 'goblin', 'goblin', 'goblin', 'goblin', 'werewolf', 'werewolf'], // Lv 61 hills: starting team wins 0%, random 6 units win 87%
  [1, 'skeleton', 'skeleton', 'skeleton', 'zombie', 'zombie', 'zombie'], // Lv 62 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'farmer', 'farmer'], // Lv 63 farm: starting team wins 0%, random 6 units win 99%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'archer', 'archer'], // Lv 64 farm: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'farmer', 'farmer', 'farmer', 'farmer'], // Lv 65 farm: starting team wins 0%, random 6 units win 100%
  [1, 'forager', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'crossbowman'], // Lv 66 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'zombie', 'skeleton', 'skeleton', 'apprentice'], // Lv 67 cemetery: starting team wins 0%, random 6 units win 97%
  [1, 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer', 'archer'], // Lv 68 hills: starting team wins 0%, random 6 units win 78%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'goblin', 'goblin'], // Lv 69 hills: starting team wins 0%, random 6 units win 77%
  [1, 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton'], // Lv 70 cemetery: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'farmer', 'archer', 'archer', 'archer'], // Lv 71 farm: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'farmer', 'farmer'], // Lv 72 farm: starting team wins 0%, random 6 units win 100%
  [1, 'farmer', 'farmer', 'farmer', 'farmer', 'werewolf', 'werewolf'], // Lv 73 farm: starting team wins 0%, random 6 units win 94%
  [1, 'archer', 'archer', 'archer', 'archer', 'farmer', 'farmer'], // Lv 74 farm: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 75 beach: starting team wins 0%, random 6 units win 100%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'zombie'], // Lv 76 beach: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'werewolf', 'zombie', 'zombie', 'skeleton', 'skeleton'], // Lv 77 cemetery: starting team wins 0%, random 6 units win 97%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'wizard'], // Lv 78 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'shellwarrior', 'shellwarrior', 'zombie', 'shellwarrior', 'forager'], // Lv 79 beach: starting team wins 0%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'werewolf', 'werewolf'], // Lv 80 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 81 beach: starting team wins 0%, random 6 units win 100%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 82 cemetery: starting team wins 0%, random 6 units win 92%
  [1, 'werewolf', 'werewolf', 'werewolf', 'farmer', 'farmer', 'farmer'], // Lv 83 farm: starting team wins 0%, random 6 units win 89%
  [1, 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer'], // Lv 84 farm: starting team wins 0%, random 6 units win 95%
  [1, 'archer', 'archer', 'archer', 'archer', 'werewolf', 'werewolf'], // Lv 85 farm: starting team wins 0%, random 6 units win 86%
  [1, 'farmer', 'farmer', 'archer', 'archer', 'werewolf', 'werewolf'], // Lv 86 farm: starting team wins 0%, random 6 units win 91%
  [1, 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie', 'zombie', 'crossbowman'], // Lv 87 beach: starting team wins 0%, random 6 units win 97%
  [1, 'crossbowman', 'shellwarrior', 'shellwarrior', 'zombie', 'crossbowman', 'forager'], // Lv 88 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'zombie', 'shellwarrior', 'shellwarrior', 'skeleton'], // Lv 89 beach: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie', 'zombie'], // Lv 90 cemetery: starting team wins 0%, random 6 units win 88%
  [1, 'guard', 'guard', 'guard', 'archer', 'archer'], // Lv 91 castle: starting team wins 0%, random 6 units win 98%
  [1, 'guard', 'guard', 'crossbowman', 'crossbowman', 'archer'], // Lv 92 castle: starting team wins 0%, random 6 units win 95%
  [1, 'knight', 'guard', 'guard', 'archer', 'archer'], // Lv 93 castle: starting team wins 0%, random 6 units win 95%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'forager'], // Lv 94 farm: starting team wins 0%, random 6 units win 91%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'archer', 'archer'], // Lv 95 farm: starting team wins 0%, random 6 units win 73%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'archer'], // Lv 96 farm: starting team wins 0%, random 6 units win 71%
  [1, 'skeleton', 'skeleton', 'skeleton', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 97 beach: starting team wins 0%, random 6 units win 100%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'zombie', 'forager'], // Lv 98 beach: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 99 beach: starting team wins 0%, random 6 units win 98%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'crossbowman', 'zombie'], // Lv 100 beach: starting team wins 0%, random 6 units win 98%
  [1, 'wizard', 'zombie', 'zombie', 'zombie', 'zombie', 'skeleton'], // Lv 101 cemetery: starting team wins 0%, random 6 units win 97%
  [1, 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'zombie', 'zombie'], // Lv 102 beach: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie'], // Lv 103 cemetery: starting team wins 0%, random 6 units win 85%
  [1, 'guard', 'guard', 'guard', 'guard', 'guard', 'guard'], // Lv 104 castle: starting team wins 0%, random 6 units win 70%
  [1, 'knight', 'skeleton', 'skeleton', 'skeleton', 'skeleton', 'skeleton'], // Lv 105 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'guard', 'guard'], // Lv 106 castle: starting team wins 0%, random 6 units win 57%
  [1, 'knight', 'knight', 'guard', 'guard', 'crossbowman'], // Lv 107 castle: starting team wins 0%, random 6 units win 69%
  [1, 'crossbowman', 'crossbowman', 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie'], // Lv 108 beach: starting team wins 0%, random 6 units win 94%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'wizard'], // Lv 109 cemetery: starting team wins 0%, random 6 units win 48%
  [1, 'crossbowman', 'crossbowman', 'shellwarrior', 'shellwarrior', 'shellwarrior', 'shellwarrior'], // Lv 110 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'knight'], // Lv 111 cemetery: starting team wins 0%, random 6 units win 90%
  [1, 'crossbowman', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'forager'], // Lv 112 beach: starting team wins 0%, random 6 units win 99%
  [1, 'knight', 'knight', 'knight', 'archer', 'archer', 'archer'], // Lv 113 castle: starting team wins 0%, random 6 units win 56%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman'], // Lv 114 castle: starting team wins 0%, random 6 units win 46%
  [1, 'wizard', 'wizard', 'zombie', 'zombie', 'skeleton', 'skeleton'], // Lv 115 cemetery: starting team wins 0%, random 6 units win 99%
  [1, 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 116 cemetery: starting team wins 0%, random 6 units win 73%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'crossbowman', 'zombie', 'zombie'], // Lv 117 beach: starting team wins 0%, random 6 units win 80%
  [1, 'knight', 'werewolf', 'werewolf', 'werewolf', 'zombie', 'zombie'], // Lv 118 cemetery: starting team wins 0%, random 6 units win 82%
  [1, 'knight', 'knight', 'knight', 'crossbowman', 'crossbowman', 'crossbowman'], // Lv 119 castle: starting team wins 0%, random 6 units win 16%
  [1, 'knight', 'knight', 'guard', 'guard', 'crossbowman', 'crossbowman'], // Lv 120 castle: starting team wins 0%, random 6 units win 31%
  [1, 'knight', 'knight', 'knight', 'knight', 'archer', 'archer'], // Lv 121 castle: starting team wins 0%, random 6 units win 36%
  [1, 'knight', 'knight', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 122 cemetery: starting team wins 0%, random 6 units win 82%
  [1, 'angel', 'knight', 'knight', 'crossbowman', 'crossbowman', 'guard'], // Lv 123 castle: starting team wins 0%, random 6 units win 38%
  [1, 'knight', 'knight', 'knight', 'knight', 'knight', 'crossbowman'], // Lv 124 castle: starting team wins 0%, random 6 units win 12%
  [1, 'king', 'angel', 'knight', 'knight', 'knight', 'knight'], // Lv 125 castle: starting team wins 0%, random 6 units win 12%
  [1, 'king', 'guard', 'guard', 'guard', 'knight', 'knight'], // Lv 126 castle: starting team wins 0%, random 6 units win 25%
  [1, 'knight', 'knight', 'knight', 'guard', 'guard', 'guard'], // Lv 127 castle: starting team wins 0%, random 6 units win 28%
  [1, 'wizard', 'wizard', 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 128 cemetery: starting team wins 0%, random 6 units win 37%
  [1, 'angel', 'knight', 'knight', 'knight', 'crossbowman', 'crossbowman'], // Lv 129 castle: starting team wins 0%, random 6 units win 26%
  [1, 'knight', 'knight', 'knight', 'knight', 'angel', 'crossbowman'], // Lv 130 castle: starting team wins 0%, random 6 units win 21%
  [1, 'knight', 'knight', 'knight', 'knight', 'knight', 'knight'], // Lv 131 castle: starting team wins 0%, random 6 units win 10%
];
/** How often the starting team (one Peasant, one Archer) wins each level (0-100), by level number. Made by tools/level-rate.cjs. */
export const LEVEL_START: number[] = [100, 100, 100, 100, 81, 96, 51, 47, 5, 100, 90, 100, 98, 92, 31, 36, 8, 34, 6, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 47, 0, 0, 0, 0, 0, 13, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** How often a random 6-unit team (any units) wins each level (0-100), by level number. */
export const LEVEL_RANDOM: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 97, 98, 100, 99, 100, 100, 98, 100, 99, 98, 100, 100, 86, 87, 98, 69, 87, 99, 99, 100, 100, 99, 97, 78, 77, 100, 99, 100, 94, 99, 100, 100, 97, 99, 100, 99, 100, 92, 89, 95, 86, 91, 97, 99, 99, 88, 98, 95, 95, 91, 73, 71, 100, 99, 98, 98, 97, 99, 85, 70, 99, 57, 69, 94, 48, 99, 90, 99, 56, 46, 99, 73, 80, 82, 16, 31, 36, 82, 38, 12, 12, 25, 28, 37, 26, 21, 10];
