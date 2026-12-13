// Recipes consume the current chapter's primary supplies and persistent goods.
// Jobs reserve ingredients when a batch starts, never while waiting in line.
export const facilities = [
  [
    "Cookhouse",
    0,
    300,
    "Prepare meals for the whole party. Use a finished meal from Stores.",
    "food",
  ],
  [
    "Research hall",
    0,
    400,
    "Staff the hall to produce insight for advanced skills.",
    "compass",
  ],
  [
    "Rune forge",
    0,
    500,
    "Create enchanted equipment. Fit items to individual units in Gear.",
    "training",
  ],
  [
    "Foundry",
    1,
    650,
    "Refine ingots and weave advanced materials for higher-tier recipes.",
    "wood",
  ],
  [
    "Conservatory",
    2,
    850,
    "Grow cultures and convert spare food into rare supplies.",
    "seed",
  ],
];
export const items = {
  stew: ["Sunfruit stew", "Move 30% faster for 45 seconds."],
  roast: ["Feast", "Regenerate 6 health per second for 90 seconds."],
  tea: [
    "Moon tea",
    "Carry three extra regional supplies per trip for two minutes.",
  ],
  ration: ["Trail cakes", "Double field work for 60 seconds."],
  insight: ["Insight", "Spent when researching the second and third tiers."],
  ink: ["Star ink", "A catalyst for high-level research and enchantment."],
  ingot: ["Alloy", "Refined metal used at the rune forge."],
  silk: ["Sky silk", "Woven fiber used in gear and travel rations."],
  culture: ["Spore culture", "Living material used for rare supplies."],
  fang: ["Sun fang", "+25% attack", "Weapon", 0.25, 0xffc75f],
  echo: ["Storm echo", "+55% attack", "Weapon", 0.55, 0x7bb8ff],
  nova: ["Nova shard", "+90% attack", "Weapon", 0.9, 0xf586ff],
  star: ["Astral pulse", "+130% attack", "Weapon", 1.3, 0x59ffdf],
  heart: ["World soul", "+180% attack", "Weapon", 1.8, 0xffeb61],
  mantle: ["Bark mantle", "Reduce damage by 20%", "Armor", 0.2],
  plate: ["Sky mantle", "Reduce damage by 40%", "Armor", 0.4],
  veil: ["Prism veil", "Reduce damage by 65%", "Armor", 0.65],
  pack: ["Woven sack", "+2 regional supplies per trip", "Tool", 2],
  chest: ["Courier frame", "+4 regional supplies per trip", "Tool", 4],
  warp: ["Gravity bag", "+7 regional supplies per trip", "Tool", 7],
  ward: [
    "Dawn choir",
    "Allies within five steps take 15% less damage",
    "Armor",
    0.25,
  ],
  sap: ["Bloodleaf", "Restore 18% of damage dealt", "Weapon", 0.36, 0xfc5978],
  wave: [
    "Roaring tide",
    "Splash damage against nearby foes",
    "Weapon",
    0.32,
    0x68cfff,
  ],
  swift: ["Bramble gloves", "Gather twice as fast", "Tool", 1],
  seed: ["Seed", "Restore a depleted resource."],
  exotic: ["Rare extract", "Adds to the local overseas supply."],
};
// [facility, chapter, output, quantity, seconds, costs]
export const recipes = [
  [0, 0, "stew", 1, 14, { food: 60 }],
  [0, 0, "roast", 1, 21, { food: 60, wood: 15 }],
  [0, 1, "tea", 1, 20, { food: 40, b: 8 }],
  [0, 2, "ration", 2, 30, { food: 60, silk: 1 }],
  [1, 0, "insight", 3, 18, { food: 30, wood: 18 }],
  [1, 1, "insight", 4, 28, { a: 10, b: 10 }],
  [1, 2, "ink", 2, 22, { c: 10, insight: 2 }],
  [1, 3, "insight", 7, 30, { ink: 1, food: 50 }],
  [2, 0, "fang", 1, 14, { wood: 30, a: 6 }],
  [2, 0, "pack", 1, 14, { wood: 20, b: 5 }],
  [2, 0, "mantle", 1, 13, { wood: 25, food: 25 }],
  [2, 1, "echo", 1, 18, { fang: 1, ingot: 2 }],
  [2, 1, "plate", 1, 20, { mantle: 1, silk: 1, ingot: 1 }],
  [2, 2, "chest", 1, 17, { pack: 1, silk: 2 }],
  [2, 2, "nova", 1, 22, { echo: 1, ink: 1, ingot: 2 }],
  [2, 3, "star", 1, 24, { nova: 1, ink: 2, c: 8 }],
  [2, 3, "veil", 1, 24, { plate: 1, ink: 1, silk: 2 }],
  [2, 3, "warp", 1, 19, { chest: 1, ink: 1, culture: 1 }],
  [2, 4, "heart", 1, 26, { star: 1, culture: 3, ink: 1 }],
  [3, 1, "ingot", 3, 16, { a: 10, wood: 32 }],
  [3, 1, "silk", 2, 12, { b: 8, food: 16 }],
  [3, 3, "ingot", 8, 18, { ink: 1, wood: 55 }],
  [4, 2, "culture", 3, 16, { food: 60, seed: 1 }],
  [4, 2, "seed", 3, 17, { food: 75 }],
  [4, 2, "exotic", 6, 30, { culture: 2, b: 15, c: 2 }],
  [2, 0, "sap", 1, 23, { food: 75, b: 12 }],
  [2, 1, "wave", 1, 20, { ingot: 1, b: 12 }],
  [2, 0, "swift", 1, 20, { wood: 35, b: 10 }],
  [2, 2, "ward", 1, 28, { ingot: 2, silk: 1, ink: 1 }],
];
// Recipes draw heavily on basic supplies so kitchens and forges compete with
// construction for the island's harvest.
for (const r of recipes)
  for (const k of ["food", "wood"]) if (r[5][k]) r[5][k] *= 3;
export function makeProduction() {
  return {
    inventory: {},
    buffs: {},
    mills: facilities.map(() => ({
      queue: [],
      repeat: null,
      active: null,
      worked: 0,
      limit: 6,
    })),
  };
}
export function insightFee(i) {
  return i === 9 ? 4 : [0, 1, 2][i % 3];
}
