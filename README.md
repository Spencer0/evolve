# Evolve · Wild Origins

[Play in the browser](https://spencer0.github.io/evolve/)

Lead four monkeys from Sunleaf Cay through five chapters on Earth and Lyra. Each port opens a local RTS map. The globe connects ports by ship.

## First voyage

1. Select workers and click trees. Collect 40 wood and place the Workshop on open ground near camp.
2. Click Flint or Vine to locate a deposit, then click the crystals with workers selected. Each deposit supports up to three gatherers.
3. Research Knotted rope in Skills. Open the Journal, locate the Outrigger, then send workers to the shipyard. Sail from the Globe once the hull is complete.
4. Build a Research hall in Industry. Queue Insight or choose Maintain to keep a target quantity in stock. Assign up to three workers per building. Field orders take them off shift.
5. Serve meals in Industry and equip units in Gear after building a Rune forge. Unequip an item to return it to stores for an upgrade.

Secure five ports, master two skill paths, then research the chapter's final skill. Advance at camp. Regional supplies and skills reset at each age. Production buildings, finished goods and permanent legacies carry over.

## Controls and saving

Drag to select, Shift-click to add, and right-click to move or interact. Press I for idle workers, Q for everyone and C for camp. Pan with WASD, zoom with the wheel and orbit with middle drag. Space recenters. M opens the Globe, T opens Skills and J opens the Journal.

The game pauses in management screens. One local save is kept per browser profile and site. Production shifts resume after reloading. Reassign field orders. Use New campaign in the Journal to reset.

## Development

Use Node 20 or later. Run `npm ci`, then `npm run dev`. Use `npm run build` for the static site in `dist/`.

Run `npm test` with Chromium installed at `/usr/bin/chromium`, set `CHROME_PATH` or install the test browser with `npx playwright install chromium`. The campaign simulation advances the game clock in 0.2-second steps, skipping rendering, voyages and cinematics. Its duration is a balance benchmark. Separate browser tests use seeded supplies to exercise the management screens, save restoration and first voyage.
