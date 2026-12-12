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
export const GAP_PICK: Record<string, number> = {"22,173":7,"10,171":3,"59,199":0,"25,149":1,"62,179":9,"70,206":9,"50,158":0,"37,148":6,"76,201":2,"73,175":2,"60,154":3,"82,190":3,"45,146":5,"85,177":3,"71,150":9,"82,149":3,"88,203":2,"94,213":1,"42,116":1,"96,180":7,"24,102":0,"97,168":1,"73,126":4,"107,203":3,"110,192":1,"50,107":0,"107,213":2,"62,105":2,"84,125":8,"112,161":4,"113,147":6,"103,126":0,"116,121":2,"127,135":3,"129,124":6,"17,78":7,"25,77":1,"73,103":6,"91,120":6,"92,112":2,"63,79":6,"61,66":2,"82,81":0,"105,110":1,"104,100":7,"142,198":3,"105,88":4,"119,97":6,"130,100":6,"160,177":0,"20,53":2,"49,43":3,"70,50":7,"60,38":6,"72,36":3,"82,35":9,"100,53":2,"155,151":5,"139,79":2,"151,76":0,"26,39":6,"41,35":3,"82,23":0,"93,24":5,"105,26":0,"176,116":0,"47,25":6,"72,17":2,"147,65":2,"146,53":9,"161,75":2,"176,137":3,"171,54":5,"177,67":2,"95,12":7,"124,18":4,"146,41":5,"162,88":5,"189,95":4,"199,118":6,"210,141":9,"225,124":0,"174,91":1,"184,81":0,"188,59":7,"192,83":3,"195,48":4,"199,82":0,"201,61":0,"205,93":2,"207,71":6,"221,145":9,"215,87":5,"248,204":0,"239,120":3,"243,127":9,"247,136":9,"247,193":7,"242,104":5,"251,102":1,"254,145":0,"224,54":5,"233,73":1,"242,170":3,"258,189":8,"248,89":7,"276,201":6,"255,85":0,"260,80":7,"269,172":1,"272,108":5,"276,97":5,"277,138":3,"280,148":9,"217,32":4,"241,45":8,"243,59":4,"257,67":3,"266,45":5,"274,54":9,"280,86":6,"287,154":7,"240,33":6,"265,33":2,"288,58":2,"299,57":2,"291,85":2,"306,70":5,"301,81":9,"296,111":1,"304,103":9,"308,134":6,"282,47":5,"295,35":8,"306,46":3,"325,45":0,"332,194":3,"330,56":3,"318,71":7,"333,183":0,"310,94":3,"316,160":4,"322,95":3,"327,162":6,"329,100":7,"337,132":6,"315,22":1,"327,83":2,"356,172":0,"327,22":3,"352,27":1,"342,44":3,"354,44":8,"364,48":1,"359,59":5,"344,68":2,"342,80":7,"363,144":8,"360,32":5,"386,56":9,"392,149":6};
/** Estimated Level Difficulty of every level (by level number), from a battle simulator: what level number it really plays like (the average of the starting-team, random-team and OP-team tests). Made by tools/level-est.cjs. */
export const LEVEL_EST: number[] = [1, 12, 2, 2, 47, 3, 2, 20, 63, 38, 2, 14, 128, 6, 15, 21, 40, 47, 46, 16, 16, 15, 49, 44, 3, 11, 28, 46, 41, 36, 57, 6, 9, 36, 19, 332, 136, 37, 49, 47, 41, 45, 17, 64, 49, 51, 35, 20, 67, 26, 51, 59, 58, 50, 295, 46, 57, 283, 131, 60, 227, 132, 67, 57, 59, 66, 51, 53, 80, 99, 53, 78, 61, 129, 69, 121, 278, 54, 129, 93, 317, 49, 338, 85, 58, 78, 112, 302, 72, 85, 15, 96, 103, 40, 301, 100, 106, 171, 270, 148, 291, 82, 171, 173, 106, 106, 105, 234, 55, 109, 157, 54, 91, 104, 67, 296, 258, 126, 264, 274, 169, 231, 42, 116, 120, 148, 41, 168, 276, 82, 281, 137, 263, 163, 158, 51, 51, 21, 169, 167, 136, 150, 51, 278, 101, 79, 249, 302, 292, 147, 173, 140, 136, 116, 157, 294, 153, 124, 143, 192, 230, 145, 264, 168, 193, 290, 162, 97, 48, 196, 162, 161, 194, 240, 75, 168, 149, 271, 227, 289, 239, 203, 191, 177, 129, 11, 304, 134, 97, 144, 286, 86, 223, 186, 289, 342, 202, 175, 231, 302, 206, 313, 178, 353, 252, 135, 191, 186, 189, 275, 195, 174, 278, 163, 225, 210, 297, 207, 203, 263, 224, 197, 287, 276, 294, 263, 169, 183, 212, 283, 261, 330, 198, 298, 223, 225, 215, 135, 271, 158, 204, 246, 195, 269, 237, 220, 257, 334, 254, 270, 284, 194, 169, 253, 225, 163, 255, 234, 290, 304, 311, 132, 250, 225, 281, 281, 301, 251, 220, 298, 160, 54, 72, 256, 225, 295, 287, 305, 232, 306, 267, 302, 293, 279, 360, 208, 283, 271, 201, 280, 280, 262, 306, 272, 312, 215, 297, 288, 306, 303, 326, 245, 307, 296, 312, 310, 291, 299, 302, 309, 345];
/** Difficulty tag of every level (by level number), from the same three tests. Made by tools/level-est.cjs. */
export const LEVEL_DIFF: ('Easy' | 'Medium' | 'Hard' | 'Extreme')[] = ['Easy', 'Medium', 'Easy', 'Easy', 'Medium', 'Easy', 'Easy', 'Medium', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Easy', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Easy', 'Easy', 'Medium', 'Easy', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Hard', 'Extreme', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Extreme', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Hard', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Medium', 'Extreme', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Medium', 'Hard', 'Medium', 'Hard', 'Medium', 'Medium', 'Medium', 'Extreme', 'Hard', 'Extreme', 'Medium', 'Extreme', 'Hard', 'Extreme', 'Extreme', 'Medium', 'Extreme', 'Hard', 'Extreme', 'Extreme'];
/** How often the random 6-unit test team wins each level (0-100), by level number. Made by tools/level-est.cjs. */
export const LEVEL_RAND6: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 0, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 82, 100, 100, 77, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 93, 100, 100, 100, 11, 100, 0, 100, 100, 100, 100, 9, 100, 100, 100, 100, 100, 100, 31, 100, 100, 100, 94, 100, 67, 100, 100, 100, 100, 100, 100, 99, 100, 100, 100, 100, 100, 100, 100, 23, 98, 100, 92, 96, 100, 100, 100, 100, 100, 100, 100, 100, 99, 100, 83, 100, 84, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 94, 100, 100, 99, 10, 39, 100, 100, 100, 100, 100, 100, 90, 100, 100, 100, 100, 100, 100, 99, 100, 100, 30, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 96, 100, 78, 100, 100, 100, 100, 100, 100, 3, 100, 100, 100, 78, 100, 100, 100, 50, 0, 100, 100, 100, 89, 100, 50, 100, 0, 99, 100, 100, 100, 100, 98, 100, 100, 97, 100, 100, 100, 98, 100, 100, 93, 100, 100, 95, 89, 8, 100, 100, 100, 100, 100, 100, 1, 100, 60, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 98, 0, 100, 99, 82, 100, 100, 100, 100, 100, 100, 100, 41, 2, 0, 100, 99, 100, 93, 89, 35, 97, 100, 90, 100, 100, 100, 100, 100, 33, 90, 8, 100, 4, 100, 10, 100, 96, 0, 100, 94, 100, 100, 96, 97, 100, 24, 98, 54, 100, 92, 98, 0, 1, 0, 100, 9, 81, 2, 8, 95, 1, 83, 1, 0];
/** The random and OP 6-unit test teams. Made by tools/level-est.cjs. */
export const EST_TEAMS: string[][] = [["shellwarrior","apprentice","werewolf","king","archer","goblin"],["knight","king","wizard","knight","king","angel"]];
/** Each test's curve from yardstick to level number (starting team, random team, OP team), for the Estimated Team Power. Made by tools/level-est.cjs. */
export const EST_CURVES: { x: number[]; v: number[]; slope: number }[] = [{"x":[1,3,6,11,15,25.5,40.5,46,50,52.5,54,65.06,76,82,91,103.88,114,130.38,156.33,177.88,189.5,195.4,208.2,245.18,282.89,294.33,298.5,304.43,309.5],"v":[-1.0436,-0.4146,-0.2604,-0.1266,-0.0018,0.1176,0.2418,0.3454,0.3823,0.4075,0.5097,0.6633,0.6721,0.7269,0.7464,0.9048,0.9052,0.9426,1.0245,1.112,1.1149,1.2559,1.2842,1.3306,1.4732,1.5101,1.5967,1.6574,1.7539],"slope":0.01055},{"x":[1,3,6,11,15,16,21.5,27,31.5,38,43.5,49.5,51,53,65.06,85.35,120.14,145,166.57,189.5,193.5,203.93,214.5,236.32,257.5,267,286.71,303.9,310],"v":[-2.6171,-2.1166,-1.889,-1.7311,-1.6735,-1.5515,-1.4728,-1.3995,-1.3704,-1.3519,-1.1427,-1.1285,-1.0809,-0.91,-0.8118,-0.7436,-0.5874,-0.5668,-0.471,-0.4191,-0.3652,-0.3454,-0.324,-0.3007,-0.2795,-0.2782,-0.1547,0.0715,0.2674],"slope":0.01813},{"x":[1,3,6,11,15.5,21.5,27,32.22,41,47,52.5,64.47,84.78,120.14,145,166.57,188.5,191.5,193.5,205.71,236.32,266.5,285.58,297.5,303.9,310],"v":[-2.9339,-2.3884,-2.0471,-2.0275,-1.8649,-1.7259,-1.7254,-1.6659,-1.5037,-1.4285,-1.1959,-1.0518,-1.0159,-0.8459,-0.7804,-0.6999,-0.6762,-0.6664,-0.6417,-0.5619,-0.5497,-0.5183,-0.3919,-0.3558,-0.1695,-0.0616],"slope":0.01353}];
