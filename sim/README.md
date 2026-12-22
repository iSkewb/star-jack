# Star Jack bot sims

Human-ish bots play full duel matches using the game's own rules (the sim runs inside `index.html`, so it always uses the current numbers).

    python3 -m http.server 8765          # from the repo root
    npm i playwright-core                # once; needs a local Chrome
    node sim/run.js 300 5 > out.json     # 300 matches, 5 players
    node sim/run.js 300 5 '{"noAuc":1}'  # options: noAuc, noBounty, noBoss, noHex, arch:[...], cls:"miner", pairing:"swiss"
    python3 sim/show.py out.json

Bot archetypes: flush, pairs, mult (multiplier stacking), econ (hoards for interest), chaos (noisy). Bots misjudge module values (±25% noise), miss the best hand 15% of the time, place multipliers last, bid on legendaries by how much they'd add, hex the leader ~45% of rounds when they have spare cash.

Feel metrics: blowout3Pct (duels won by 3x+), leader5WinsPct (snowball), spectateRoundsPerPlayer (downtime after elimination), pileOnRoundsPct (leader hit by boss + 2 hexes), bounty claim rates, legendary win rates.

Result 2026-12-19 (2,400 matches): standings-based (swiss) pairing cut 3x blowouts by only 1-3 points vs random pairing, with no change to snowball; not adopted.

Result 2026-12-20 (800 matches, 5p, `modFinalWinPct` = win rate of bots holding the module at the end; fair 20%): Signal Relay 44% -> ~31% (echo now half strength), Overdrive 40% -> ~34% (x2 -> x1.75), Wormhole Dice 32% -> 29% (x1-3 -> x1-2.5). Also Nav +20 -> +30, Convoy Beacon +18 -> +26, Tractor Beam $8 -> $6, Cargo Expander $6 -> $5. Run to run noise is about +-5 points per module. Env: SJ_URL (page folder URL) and SJ_SIM (path to sim.js) override run.js defaults.

Sectors and class decks (2026-12-20): each sim match rolls a random sector (`{"sector":"ion"}` to force one, `{"noSector":1}` for none, `{"noDeck":1}` for standard decks); run.js prints `bySector`. 1,000 matches: classes 15-24% wins after cutting the Gambler deck to "2s are Aces" (2s→A and 3s→K gave Gambler 33%).

Class pass 2026-12-22 (4,800 matches, half with `{"noAuc":1,"noBoss":1,"noHex":1}` to stand in for Quick mode): Freighter won ~26%, Dreadnought ~17%, Mining Barge ~16% (fair 20%). Hull and payday tweaks alone barely moved them; starting decks did. Now Freighter -4 hull and "No 2s (48 cards)", Dreadnought +5 hull and "2s and 3s are 10s", Mining Barge +$4, Docking Clamp +8 (was +10, 34-39% final-grid win rate). After: classes 17.5-23.5%.
