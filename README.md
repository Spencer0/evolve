# Evolve · Wild Origins

[Play in the browser](https://spencer0.github.io/evolve/)

Lead four monkeys from Sunleaf Cay through five chapters on Earth and Lyra. Each chapter has five main ports and one optional discovery expedition. Each port opens a local RTS map. The globe connects ports by ship.

## First voyage

1. Select workers and click trees. Collect 250 wood and place the Workshop on open ground near camp. Expect to strip much of the starter island before the first voyage.
2. Click Flint or Vine to locate a deposit, then click the crystals with workers selected. Each deposit supports up to three gatherers.
3. Research Knotted rope in Skills. Open the Journal, locate the Outrigger, then send workers to the shipyard. Sail from the Globe once the hull is complete.
4. Build a Research hall in Industry. Queue Insight or choose Maintain to keep a target quantity in stock. Assign up to three workers per building. Field orders take them off shift.
5. Serve meals in Industry and equip units in Gear after building a Rune forge. Unequip an item to return it to stores for an upgrade.

## Evolution

- Buy Baskets at camp or Training at the lodge. In later ages, choose a permanent legacy in Skills. Upgrade the Research hall each age in Industry.
- Learn the second Navigation skill and master any path by learning its third skill to reach port four. Master another path to reach port five.
- After securing four main ports, start the chapter project in Skills. Up to three hall workers can research while you sail. The project pauses other hall orders and keeps its progress when unstaffed.
- Finish research and secure all five main ports to unlock Evolve or Launch at camp. On Lyra, meeting both goals unites the colonies.

Regional supplies, insight and skills reset at each age. Production buildings, finished goods, trade contracts, heroes and permanent legacies carry over.

## Expeditions

Upgrade housing at camp to grow the tribe. Train guards, menders, rangers and specialists at the lodge. Send a party to protect workers on contested deposits. Raiders can destroy the camp, and a full party wipe ends the expedition. Regroup to try the port again.

Use Explore to find ruins, caches, allies and hidden guardians. The Journal shows trade contracts. The clock button cycles between normal, double and triple speed.

## Controls and saving

Drag to select, Shift-click units to add, and right-click to move or interact. Shift queues orders. Ctrl + 1–9 stores groups and the number alone recalls one. Double-click selects matching units. Drag with two fingers to pan and pinch to zoom. Press I for idle workers, Q for everyone and C for camp. Pan with WASD, zoom with the wheel and orbit with middle drag. Space recenters. M opens the Globe, T opens Skills and J opens the Journal.

The game pauses in management screens. Menu → Campaigns manages three browser-local saves and JSON file backups. After installation, the production site can reopen offline. Use the same browser profile and site to keep saves.

## Development

Use Node 20 or later. Run `npm ci`, then `npm run dev`. Use `npm run build` for the static site in `dist/`.

Run `npm test` with Chromium installed at `/usr/bin/chromium`, set `CHROME_PATH` or install the test browser with `npx playwright install chromium`. The campaign simulation advances the game clock in 0.2-second steps, skipping rendering, voyages and cinematics. Its duration is a balance benchmark. Browser tests cover the menus, saved orders, first voyage, defeat and retry, combat phases and production. See [the playtest tracker](REVIEW.md) for coverage and limitations.
