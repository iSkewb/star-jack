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
