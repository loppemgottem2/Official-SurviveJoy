// Made by a battle simulator: each level was played against thousands of random 6-unit teams and given
// a unique enemy team made of units that fit its area: easy near the portal, getting harder along the trail,
// hardest by the castle.
// [stat scale, ...enemy units] by level number (1-131).
export const LEVEL_TEAMS: [number, ...string[]][] = [
  [1, 'peasant'], // Lv 1 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant'], // Lv 2 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant'], // Lv 3 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'farmer'], // Lv 4 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant'], // Lv 5 meadow: starting team wins 82%, random 6 units win 100%
  [1, 'peasant', 'farmer'], // Lv 6 meadow: starting team wins 96%, random 6 units win 100%
  [1, 'farmer', 'farmer'], // Lv 7 meadow: starting team wins 52%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'farmer'], // Lv 8 forest: starting team wins 46%, random 6 units win 100%
  [1, 'peasant', 'peasant', 'peasant', 'peasant'], // Lv 9 meadow: starting team wins 5%, random 6 units win 100%
  [1, 'goblin'], // Lv 10 meadow: starting team wins 100%, random 6 units win 100%
  [1, 'goblin', 'peasant'], // Lv 11 meadow: starting team wins 89%, random 6 units win 100%
  [1, 'peasant', 'forager'], // Lv 12 forest: starting team wins 100%, random 6 units win 100%
  [1, 'forager', 'peasant', 'forager'], // Lv 13 forest: starting team wins 98%, random 6 units win 100%
  [1, 'peasant', 'archer'], // Lv 14 forest: starting team wins 91%, random 6 units win 100%
  [1, 'goblin', 'peasant', 'peasant'], // Lv 15 meadow: starting team wins 29%, random 6 units win 100%
  [1, 'farmer', 'goblin'], // Lv 16 meadow: starting team wins 31%, random 6 units win 100%
  [1, 'peasant', 'farmer', 'farmer'], // Lv 17 meadow: starting team wins 7%, random 6 units win 100%
  [1, 'archer', 'archer'], // Lv 18 forest: starting team wins 35%, random 6 units win 100%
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
  [1, 'peasant', 'apprentice', 'apprentice'], // Lv 35 church: starting team wins 8%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'peasant'], // Lv 36 church: starting team wins 0%, random 6 units win 99%
  [1, 'goblin', 'archer', 'goblin', 'archer', 'archer'], // Lv 37 hills: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 38 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'peasant', 'apprentice', 'peasant'], // Lv 39 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 40 church: starting team wins 0%, random 6 units win 100%
  [1, 'peasant', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 41 church: starting team wins 0%, random 6 units win 100%
  [1, 'archer', 'skeleton', 'goblin', 'goblin', 'archer', 'goblin'], // Lv 42 hills: starting team wins 0%, random 6 units win 99%
  [1, 'apprentice', 'apprentice', 'apprentice'], // Lv 43 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'goblin', 'goblin', 'apprentice', 'goblin', 'apprentice'], // Lv 44 church: starting team wins 0%, random 6 units win 98%
  [1, 'goblin', 'werewolf', 'goblin', 'goblin', 'goblin'], // Lv 45 hills: starting team wins 0%, random 6 units win 99%
  [1, 'apprentice', 'peasant', 'apprentice', 'peasant', 'peasant', 'apprentice'], // Lv 46 church: starting team wins 0%, random 6 units win 100%
  [1, 'apprentice', 'peasant', 'peasant', 'apprentice', 'apprentice'], // Lv 47 church: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'goblin', 'archer', 'werewolf', 'archer'], // Lv 48 hills: starting team wins 0%, random 6 units win 97%
  [1, 'peasant', 'peasant', 'apprentice', 'apprentice'], // Lv 49 church: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'archer', 'archer', 'goblin', 'goblin'], // Lv 50 hills: starting team wins 0%, random 6 units win 99%
  [1, 'archer', 'werewolf', 'goblin', 'werewolf', 'goblin'], // Lv 51 hills: starting team wins 0%, random 6 units win 98%
  [1, 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice', 'apprentice'], // Lv 52 church: starting team wins 0%, random 6 units win 98%
  [1, 'apprentice', 'wizard', 'apprentice', 'apprentice', 'wizard', 'apprentice'], // Lv 53 church: starting team wins 0%, random 6 units win 96%
  [1, 'archer', 'werewolf', 'werewolf', 'archer', 'archer'], // Lv 54 hills: starting team wins 0%, random 6 units win 97%
  [1, 'farmer', 'farmer', 'farmer'], // Lv 55 farm: starting team wins 0%, random 6 units win 100%
  [1, 'werewolf', 'farmer', 'peasant', 'archer', 'werewolf', 'archer'], // Lv 56 farm: starting team wins 0%, random 6 units win 96%
  [1, 'wizard', 'peasant', 'peasant', 'wizard', 'wizard', 'wizard'], // Lv 57 church: starting team wins 0%, random 6 units win 97%
  [1, 'archer', 'goblin', 'archer', 'werewolf', 'werewolf', 'archer'], // Lv 58 hills: starting team wins 0%, random 6 units win 87%
  [1, 'apprentice', 'wizard', 'wizard', 'apprentice', 'apprentice', 'wizard'], // Lv 59 church: starting team wins 0%, random 6 units win 93%
  [1, 'wizard', 'apprentice', 'wizard', 'apprentice', 'wizard', 'wizard'], // Lv 60 church: starting team wins 0%, random 6 units win 85%
  [1, 'goblin', 'goblin', 'archer', 'werewolf', 'goblin', 'werewolf'], // Lv 61 hills: starting team wins 0%, random 6 units win 87%
  [1, 'werewolf', 'zombie', 'werewolf', 'skeleton', 'zombie', 'zombie'], // Lv 62 cemetery: starting team wins 0%, random 6 units win 94%
  [1, 'archer', 'farmer', 'werewolf', 'werewolf', 'farmer', 'farmer'], // Lv 63 farm: starting team wins 0%, random 6 units win 94%
  [1, 'archer', 'farmer', 'farmer', 'archer', 'farmer', 'werewolf'], // Lv 64 farm: starting team wins 0%, random 6 units win 97%
  [1, 'archer', 'farmer', 'farmer', 'farmer', 'farmer', 'werewolf'], // Lv 65 farm: starting team wins 0%, random 6 units win 98%
  [1, 'forager', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'crossbowman'], // Lv 66 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'zombie', 'apprentice', 'werewolf', 'zombie', 'werewolf'], // Lv 67 cemetery: starting team wins 0%, random 6 units win 87%
  [1, 'werewolf', 'werewolf', 'archer', 'goblin', 'goblin', 'archer'], // Lv 68 hills: starting team wins 0%, random 6 units win 86%
  [1, 'werewolf', 'archer', 'goblin', 'archer', 'archer', 'archer'], // Lv 69 hills: starting team wins 0%, random 6 units win 93%
  [1, 'zombie', 'zombie', 'zombie', 'wizard', 'werewolf', 'werewolf'], // Lv 70 cemetery: starting team wins 0%, random 6 units win 86%
  [1, 'archer', 'werewolf', 'archer', 'archer', 'archer', 'werewolf'], // Lv 71 farm: starting team wins 0%, random 6 units win 86%
  [1, 'werewolf', 'werewolf', 'farmer', 'archer', 'archer', 'archer'], // Lv 72 farm: starting team wins 0%, random 6 units win 89%
  [1, 'farmer', 'werewolf', 'farmer', 'farmer', 'werewolf', 'farmer'], // Lv 73 farm: starting team wins 0%, random 6 units win 95%
  [1, 'farmer', 'werewolf', 'werewolf', 'farmer', 'archer', 'archer'], // Lv 74 farm: starting team wins 0%, random 6 units win 91%
  [1, 'shellwarrior', 'shellwarrior', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 75 beach: starting team wins 0%, random 6 units win 98%
  [1, 'zombie', 'zombie', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie'], // Lv 76 beach: starting team wins 0%, random 6 units win 97%
  [1, 'werewolf', 'zombie', 'werewolf', 'werewolf', 'werewolf', 'wizard'], // Lv 77 cemetery: starting team wins 0%, random 6 units win 63%
  [1, 'zombie', 'werewolf', 'werewolf', 'werewolf', 'werewolf', 'werewolf'], // Lv 78 cemetery: starting team wins 0%, random 6 units win 81%
  [1, 'zombie', 'shellwarrior', 'shellwarrior', 'zombie', 'shellwarrior', 'forager'], // Lv 79 beach: starting team wins 0%, random 6 units win 100%
  [1, 'skeleton', 'skeleton', 'knight', 'wizard', 'werewolf', 'zombie'], // Lv 80 cemetery: starting team wins 0%, random 6 units win 93%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'zombie', 'zombie'], // Lv 81 beach: starting team wins 0%, random 6 units win 98%
  [1, 'zombie', 'zombie', 'zombie', 'zombie', 'zombie', 'zombie'], // Lv 82 cemetery: starting team wins 0%, random 6 units win 93%
  [1, 'archer', 'farmer', 'werewolf', 'farmer', 'werewolf', 'werewolf'], // Lv 83 farm: starting team wins 0%, random 6 units win 87%
  [1, 'farmer', 'werewolf', 'farmer', 'werewolf', 'werewolf', 'farmer'], // Lv 84 farm: starting team wins 0%, random 6 units win 90%
  [1, 'archer', 'werewolf', 'werewolf', 'archer', 'archer', 'werewolf'], // Lv 85 farm: starting team wins 0%, random 6 units win 81%
  [1, 'farmer', 'werewolf', 'archer', 'werewolf', 'archer', 'werewolf'], // Lv 86 farm: starting team wins 0%, random 6 units win 83%
  [1, 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie', 'zombie', 'crossbowman'], // Lv 87 beach: starting team wins 0%, random 6 units win 97%
  [1, 'crossbowman', 'shellwarrior', 'shellwarrior', 'zombie', 'crossbowman', 'forager'], // Lv 88 beach: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'zombie', 'zombie', 'shellwarrior', 'zombie', 'crossbowman'], // Lv 89 beach: starting team wins 0%, random 6 units win 98%
  [1, 'skeleton', 'werewolf', 'knight', 'zombie', 'knight', 'werewolf'], // Lv 90 cemetery: starting team wins 0%, random 6 units win 82%
  [1, 'knight', 'archer', 'archer', 'knight', 'crossbowman'], // Lv 91 castle: starting team wins 0%, random 6 units win 85%
  [1, 'angel', 'archer', 'angel', 'knight', 'guard', 'crossbowman'], // Lv 92 castle: starting team wins 0%, random 6 units win 66%
  [1, 'archer', 'knight', 'guard', 'angel', 'knight'], // Lv 93 castle: starting team wins 0%, random 6 units win 86%
  [1, 'werewolf', 'archer', 'werewolf', 'werewolf', 'peasant', 'archer'], // Lv 94 farm: starting team wins 0%, random 6 units win 92%
  [1, 'werewolf', 'archer', 'werewolf', 'werewolf', 'forager', 'archer'], // Lv 95 farm: starting team wins 0%, random 6 units win 93%
  [1, 'archer', 'werewolf', 'goblin', 'archer', 'werewolf', 'werewolf'], // Lv 96 farm: starting team wins 0%, random 6 units win 80%
  [1, 'zombie', 'shellwarrior', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie'], // Lv 97 beach: starting team wins 0%, random 6 units win 98%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'zombie', 'forager'], // Lv 98 beach: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'zombie', 'zombie', 'shellwarrior', 'shellwarrior', 'zombie'], // Lv 99 beach: starting team wins 0%, random 6 units win 99%
  [1, 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'crossbowman', 'zombie'], // Lv 100 beach: starting team wins 0%, random 6 units win 98%
  [1, 'werewolf', 'knight', 'wizard', 'werewolf', 'werewolf', 'werewolf'], // Lv 101 cemetery: starting team wins 0%, random 6 units win 51%
  [1, 'zombie', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'forager'], // Lv 102 beach: starting team wins 0%, random 6 units win 99%
  [1, 'zombie', 'knight', 'werewolf', 'werewolf', 'knight', 'werewolf'], // Lv 103 cemetery: starting team wins 0%, random 6 units win 72%
  [1, 'guard', 'guard', 'angel', 'knight', 'king', 'angel'], // Lv 104 castle: starting team wins 0%, random 6 units win 50%
  [1, 'werewolf', 'knight', 'knight', 'werewolf', 'werewolf', 'werewolf'], // Lv 105 cemetery: starting team wins 0%, random 6 units win 66%
  [1, 'guard', 'archer', 'knight', 'king', 'archer', 'angel'], // Lv 106 castle: starting team wins 0%, random 6 units win 60%
  [1, 'crossbowman', 'crossbowman', 'crossbowman', 'knight', 'guard', 'guard'], // Lv 107 castle: starting team wins 0%, random 6 units win 41%
  [1, 'crossbowman', 'crossbowman', 'shellwarrior', 'shellwarrior', 'crossbowman', 'zombie'], // Lv 108 beach: starting team wins 0%, random 6 units win 95%
  [1, 'werewolf', 'knight', 'knight', 'werewolf', 'zombie', 'knight'], // Lv 109 cemetery: starting team wins 0%, random 6 units win 56%
  [1, 'shellwarrior', 'crossbowman', 'crossbowman', 'shellwarrior', 'crossbowman', 'zombie'], // Lv 110 beach: starting team wins 0%, random 6 units win 94%
  [1, 'werewolf', 'wizard', 'knight', 'werewolf', 'werewolf', 'knight'], // Lv 111 cemetery: starting team wins 0%, random 6 units win 41%
  [1, 'crossbowman', 'shellwarrior', 'zombie', 'shellwarrior', 'zombie', 'forager'], // Lv 112 beach: starting team wins 0%, random 6 units win 99%
  [1, 'knight', 'crossbowman', 'knight', 'archer', 'angel', 'archer'], // Lv 113 castle: starting team wins 0%, random 6 units win 56%
  [1, 'angel', 'knight', 'archer', 'angel', 'guard', 'knight'], // Lv 114 castle: starting team wins 0%, random 6 units win 56%
  [1, 'werewolf', 'werewolf', 'knight', 'wizard', 'knight', 'zombie'], // Lv 115 cemetery: starting team wins 0%, random 6 units win 53%
  [1, 'knight', 'werewolf', 'zombie', 'knight', 'zombie', 'knight'], // Lv 116 cemetery: starting team wins 0%, random 6 units win 60%
  [1, 'crossbowman', 'shellwarrior', 'crossbowman', 'zombie', 'shellwarrior', 'crossbowman'], // Lv 117 beach: starting team wins 0%, random 6 units win 94%
  [1, 'werewolf', 'werewolf', 'knight', 'knight', 'knight', 'werewolf'], // Lv 118 cemetery: starting team wins 0%, random 6 units win 52%
  [1, 'crossbowman', 'guard', 'king', 'king', 'king', 'angel'], // Lv 119 castle: starting team wins 0%, random 6 units win 42%
  [1, 'knight', 'crossbowman', 'guard', 'king', 'guard', 'guard'], // Lv 120 castle: starting team wins 0%, random 6 units win 33%
  [1, 'knight', 'knight', 'archer', 'knight', 'archer', 'knight'], // Lv 121 castle: starting team wins 0%, random 6 units win 35%
  [1, 'knight', 'knight', 'skeleton', 'knight', 'werewolf', 'werewolf'], // Lv 122 cemetery: starting team wins 0%, random 6 units win 63%
  [1, 'archer', 'king', 'knight', 'crossbowman', 'king', 'crossbowman'], // Lv 123 castle: starting team wins 0%, random 6 units win 29%
  [1, 'crossbowman', 'knight', 'crossbowman', 'king', 'guard', 'angel'], // Lv 124 castle: starting team wins 0%, random 6 units win 37%
  [1, 'archer', 'knight', 'angel', 'knight', 'crossbowman', 'knight'], // Lv 125 castle: starting team wins 0%, random 6 units win 37%
  [1, 'guard', 'king', 'knight', 'archer', 'guard', 'knight'], // Lv 126 castle: starting team wins 0%, random 6 units win 31%
  [1, 'knight', 'crossbowman', 'guard', 'knight', 'knight', 'guard'], // Lv 127 castle: starting team wins 0%, random 6 units win 24%
  [1, 'werewolf', 'wizard', 'knight', 'knight', 'zombie', 'zombie'], // Lv 128 cemetery: starting team wins 0%, random 6 units win 66%
  [1, 'king', 'angel', 'guard', 'king', 'crossbowman', 'knight'], // Lv 129 castle: starting team wins 0%, random 6 units win 29%
  [1, 'crossbowman', 'knight', 'knight', 'king', 'crossbowman', 'guard'], // Lv 130 castle: starting team wins 0%, random 6 units win 18%
  [1, 'knight', 'knight', 'knight', 'knight', 'king', 'angel'], // Lv 131 castle: starting team wins 0%, random 6 units win 12%
];
/** How often the starting team (one Peasant, one Archer) wins each level (0-100), by level number. Made by tools/level-rate.cjs. */
export const LEVEL_START: number[] = [100, 100, 100, 100, 82, 96, 52, 46, 5, 100, 89, 100, 98, 91, 29, 31, 7, 35, 6, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** How often a random 6-unit team (any units) wins each level (0-100), by level number. */
export const LEVEL_RANDOM: number[] = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 99, 100, 100, 100, 100, 100, 99, 100, 98, 99, 100, 100, 97, 100, 99, 98, 98, 96, 97, 100, 96, 97, 87, 93, 85, 87, 94, 94, 97, 98, 99, 87, 86, 93, 86, 86, 89, 95, 91, 98, 97, 63, 81, 100, 93, 98, 93, 87, 90, 81, 83, 97, 99, 98, 82, 85, 66, 86, 92, 93, 80, 98, 99, 99, 98, 51, 99, 72, 50, 66, 60, 41, 95, 56, 94, 41, 99, 56, 56, 53, 60, 94, 52, 42, 33, 35, 63, 29, 37, 37, 31, 24, 66, 29, 18, 12];
