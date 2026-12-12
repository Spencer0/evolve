// The first landing in each chapter is the capital. Each tuple describes a
// physical location on the globe, its field objective and optional guardian.
export const chapters = [
  {
    name: "The first crossing",
    goods: ["Flint", "Vine", "Pearl"],
    craft: "Outrigger",
    final: "Wayfinding",
    places: [
      [
        "Sunleaf Cay",
        8,
        -153,
        "ship",
        "Bind the first hull at the southern jetty. The tide pools beyond the reef hold pearls.",
      ],
      [
        "Shellwater",
        21,
        -117,
        "salvage",
        "Recover three pieces of an ancient tide chart. Send gatherers to the numbered caches and bring the fragments home.",
      ],
      [
        "Mangrove Bay",
        -17,
        -82,
        "rescue",
        "Find the stranded families. Escort each survivor to the fire to join your tribe.",
      ],
      [
        "Ember Keys",
        11,
        -48,
        "light",
        "Light the signal towers in order to mark the reef.",
        "Reef King",
      ],
      [
        "Crown Atoll",
        -22,
        4,
        "salvage",
        "Recover the crown stones and clear the passage to the highlands.",
        "Ironclaw",
      ],
    ],
  },
  {
    name: "The long winter",
    goods: ["Basalt", "Hide", "Amber"],
    craft: "Longship",
    final: "Council of clans",
    places: [
      [
        "Amber Haven",
        33,
        22,
        "ship",
        "Assemble a hull strong enough to break through the northern ice.",
      ],
      [
        "Ochre Steppe",
        49,
        60,
        "hunt",
        "Prepare three bait stations and defeat the herd leader.",
        "Elder Mammoth",
      ],
      [
        "Frostgate",
        63,
        108,
        "defend",
        "Keep guards near the workers. Protect each winter shelter until its walls stand.",
      ],
      [
        "Split Fjord",
        45,
        153,
        "rescue",
        "Escort the isolated clans to camp. Clear the ice bridge.",
        "Frost Tusk",
      ],
      [
        "Pale Summit",
        55,
        -136,
        "defend",
        "Fortify all three passes and break the siege.",
        "Glacier Bull",
      ],
    ],
  },
  {
    name: "The engine age",
    goods: ["Coal", "Iron", "Silica"],
    craft: "Steam cutter",
    final: "Orbital mechanics",
    places: [
      [
        "Riverbend",
        23,
        115,
        "ship",
        "Fit a boiler and set out for the industrial coast.",
      ],
      [
        "Salt Delta",
        4,
        78,
        "grid",
        "Connect the three pumping stations to camp in sequence. Each connected plant produces fuel.",
      ],
      [
        "Red Quarry",
        -29,
        41,
        "salvage",
        "Carry three precision bearings to the depot. Shut down the rogue drilling rig.",
        "Excavator",
      ],
      [
        "Glass Coast",
        -46,
        -9,
        "grid",
        "Raise a chain of solar furnaces. Each new furnace draws power from the last.",
      ],
      [
        "Meridian",
        -17,
        -51,
        "light",
        "Align the observatory arrays and dismantle the autonomous foundry.",
        "Iron Colossus",
      ],
    ],
  },
  {
    name: "The broken sky",
    goods: ["Ion gel", "Cobalt", "Helium"],
    craft: "Sky skiff",
    final: "Fold drive",
    places: [
      [
        "Prism City",
        3,
        -102,
        "ship",
        "Build a gravity skiff to reach the fractured planetary shield.",
      ],
      [
        "Aurora Rift",
        38,
        -69,
        "sync",
        "Split the crew. All three pylons must be staffed together to charge the shield.",
      ],
      [
        "Silent Orbit",
        66,
        -14,
        "grid",
        "Boot the uplinks in sequence. Disconnect the orbital sentry.",
        "Sentinel",
      ],
      [
        "Violet Reach",
        38,
        62,
        "defend",
        "Station defenders near each breach to contain the plasma storms.",
      ],
      [
        "Horizon Gate",
        6,
        142,
        "sync",
        "Synchronize all three gates, then defeat the rogue intelligence.",
        "Void Engine",
      ],
    ],
  },
  {
    name: "A second dawn",
    goods: ["Mycelium", "Iridium", "Stardust"],
    craft: "Solar ark",
    final: "Living worlds",
    places: [
      [
        "Lyra Landing",
        -18,
        -91,
        "ship",
        "Weave an ark to cross Lyra’s liquid sky.",
      ],
      [
        "Bloom Basin",
        19,
        -31,
        "rescue",
        "Guide three hatchlings back to the colony. Protect the brood from the warden.",
        "Shard Warden",
      ],
      [
        "Opal Shelf",
        -34,
        43,
        "sync",
        "Anchor three gravity wells simultaneously to hold the continent together.",
      ],
      [
        "Echo Spires",
        38,
        121,
        "light",
        "Reconstruct the alien song by activating the spires in sequence.",
        "Eclipse Core",
      ],
      [
        "Heart of Lyra",
        3,
        -171,
        "defend",
        "Hold each sanctuary, then destroy the last planetary parasite.",
        "World Eater",
      ],
    ],
  },
];
const names = [
  [
    "Stone adzes",
    "Trail running",
    "Sling packs",
    "Fishing nets",
    "Field medicine",
    "Shell armor",
    "Knotted rope",
    "Free diving",
    "Seed lore",
  ],
  [
    "Quarry teams",
    "Snowshoes",
    "Pack frames",
    "Smokehouses",
    "Herbalists",
    "Hide armor",
    "Bone joinery",
    "Amber cutting",
    "Animal husbandry",
  ],
  [
    "Steel picks",
    "Railroads",
    "Freight cars",
    "Irrigation",
    "Clinics",
    "Plate armor",
    "Assembly lines",
    "Glassworks",
    "Steam power",
  ],
  [
    "Laser drills",
    "Phase boots",
    "Cargo drones",
    "Hydroponics",
    "Nanomedicine",
    "Ion shields",
    "Matter printing",
    "Gas collectors",
    "Stellar fusion",
  ],
  [
    "Root grafts",
    "Blink gates",
    "Pocket space",
    "Spore gardens",
    "Regeneration",
    "Crystal skin",
    "Living stone",
    "Dust weaving",
    "Symbiosis",
  ],
];
export const effects = [
  "Primary material veins yield 50% more per trip.",
  "All units travel 28% faster in the field.",
  "Carry two extra regional resources per trip.",
  "Triple the food brought back by foragers.",
  "Camp healing and recovery are twice as fast.",
  "Halve incoming damage for the tribe.",
  "Build and restore field sites 35% faster.",
  "Gain two extra units per overseas harvest.",
  "Unlock this age’s special ability.",
];
export const powers = [
  ["Harvest song", "Double every delivery for 25 seconds."],
  ["War cry", "Double damage and prevent wounds for 20 seconds."],
  ["Overdrive", "Double construction and field work for 30 seconds."],
  ["Transmute", "Convert 80 Prism into 30 of each regional resource."],
  [
    "Star pulse",
    "Heal the party and inflict 20% of the guardian’s maximum health.",
  ],
];
export const prerequisites = [
  [],
  [0],
  [1, 4],
  [],
  [3],
  [4, 6],
  [],
  [6],
  [7, 1],
  [2, 5, 8],
];
export function skills(a) {
  return [...names[a], chapters[a].final].map((name, i) => {
    let tier = i % 3,
      branch = Math.floor(i / 3);
    const fee = [0, 0, 0, 0, 0];
    fee[i % 2] = [45, 80, 115][tier] + a * 15;
    fee[2 + (branch % 2)] = [14, 29, 48][tier] + a * 3;
    if (tier === 2) fee[4] = 24 + a * 3;
    if (i === 9) fee.splice(0, 5, 180, 160, 40, 40, 55);
    return {
      name,
      fee,
      needs: prerequisites[i],
      effect:
        i === 9
          ? a === 4
            ? "Unite the colonies."
            : "Unlock the next chapter."
          : i === 8
            ? powers[a][1]
            : effects[i],
      i,
    };
  });
}
export function available(i, learned, completed) {
  if (i === 9)
    return (
      completed === 5 &&
      [2, 5, 8].filter((n) => learned.includes(n)).length >= 2
    );
  return prerequisites[i].every((k) => learned.includes(k));
}
export const instructions = {
  ship: "Select workers and click the shipyard south of camp. Build the hull, then open the globe.",
  salvage:
    "Send gatherers to each cache. Return the cargo to camp before leaving.",
  rescue:
    "Send a worker to each shelter. Keep a unit near each rescued traveler on the walk home.",
  light:
    "Activate the numbered towers in order. Workers must stay until the light turns green.",
  hunt: "Finish the bait stations to lure out the herd leader.",
  defend:
    "Build each sanctuary with workers and keep a guard or champion within six steps.",
  grid: "Build nodes in numerical order. Each live node generates one extra material every five seconds.",
  sync: "Assign separate workers to all three pylons. Keep them staffed simultaneously.",
};
export const stationNames = {
  ship: "Shipyard",
  salvage: "Cache",
  rescue: "Shelter",
  light: "Tower",
  hunt: "Bait",
  defend: "Sanctuary",
  grid: "Generator",
  sync: "Pylon",
};
export function jobFee(a, port, i) {
  if (port === 0) return [50 + a * 10, 95 + a * 15, 24 + a * 3, 24 + a * 3, 0];
  const cost = [35 + 10 * a, 50 + 15 * a, 0, 0, 0];
  cost[2 + ((i + port) % 3)] = 30 + 6 * a;
  cost[2 + ((i + port + 1) % 3)] = 14 + 3 * a;
  return cost;
}
export const colors = ["#ffb461", "#7af5ac", "#e2a2ff"];
export function createCampaign() {
  return {
    age: 0,
    port: 0,
    elapsed: 0,
    learned: [],
    done: [],
    stores: [0, 0, 0],
    regions: {},
    power: 0,
    cooldown: 0,
    log: [],
  };
}

export const legacies = [
  [
    ["Seed keepers", "Every tree or vein yields two seeds."],
    ["Trade winds", "Each newly secured port awards 80 extra food."],
  ],
  [
    ["Iron hide", "All units take 15% less damage."],
    ["Clan lore", "Receive six insight on arrival in each new chapter."],
  ],
  [
    ["Clockwork", "Production runs 25% faster."],
    ["Field labs", "Each overseas deposit delivers one extra unit per trip."],
  ],
  [
    ["Twin suns", "Special ability cooldown falls to 45 seconds."],
    ["Starlight", "Everyone deals 30% more damage."],
  ],
];
