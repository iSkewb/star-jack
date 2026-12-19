import json,sys
d=json.load(open(sys.argv[1]))
for k in ['N','rounds','minutes','firstOut','spectateRoundsPerPlayer','blowout3Pct','cappedPct','leader5WinsPct','auction','winnerAvgLegs','allAvgLegs','legKeyWinPct','bounty','bountyClaimByType','pileOnRoundsPct','hexesPerRound']:
  if k in d: print(k,d[k])
print('arch',{k:(v['winPct'],v['avgPlace']) for k,v in d['byArch'].items()})
print('cls',{k:(v['winPct'],v['avgPlace']) for k,v in d['byClass'].items()})
print('median',d['medianScoreByRound'])
