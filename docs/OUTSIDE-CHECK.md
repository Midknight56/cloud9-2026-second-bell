# Outside check

Date: 18 December 2026. Record somebody else wrote: public match pages on vlr.gg (maps, agents, round winners, win types and kill totals).

What we checked: the rounds and plants Second Bell reads from the GRID feed (the rounds its tells are made from) against the public page of the same series. For each round: who won, on which side, how it ended, and whether a plant fits how it ended.

## Result

| Check | Matched | Of |
| --- | --- | --- |
| Series found on vlr.gg | 9 | 9 |
| Maps | 20 | 20 |
| Agents of both teams | 20 | 20 |
| Round winner | 417 | 417 |
| Side of the winner (attack or defence) | 417 | 417 |
| How the round ended | 414 | 417 |
| A plant exists when the page says the spike blew up or was defused, and none when time ran out | 415 | 417 |

## Series

| Date | Series | Public page | Games | Rounds | Winner matched | Differences listed |
| --- | --- | --- | --- | --- | --- | --- |
| 2025-01-18 | NRG vs Cloud9 | [427993](https://www.vlr.gg/427993) | 2 | 47 | 47 | 0 |
| 2025-01-20 | Cloud9 vs G2 Esports | [427997](https://www.vlr.gg/427997) | 2 | 40 | 40 | 0 |
| 2025-04-07 | Cloud9 vs MIBR | [459534](https://www.vlr.gg/459534) | 3 | 70 | 70 | 0 |
| 2025-07-18 | Cloud9 vs FURIA | [509801](https://www.vlr.gg/509801) | 2 | 34 | 34 | 5 |
| 2025-07-27 | Cloud9 vs Evil Geniuses (1) | [509811](https://www.vlr.gg/509811) | 2 | 43 | 43 | 0 |
| 2025-08-08 | Cloud9 vs 2GAME eSports | [509819](https://www.vlr.gg/509819) | 2 | 33 | 33 | 0 |
| 2025-08-17 | G2 Esports vs Cloud9 | [509830](https://www.vlr.gg/509830) | 2 | 43 | 43 | 0 |
| 2025-08-25 | Cloud9 vs 100 Thieves | [530909](https://www.vlr.gg/530909) | 2 | 46 | 46 | 0 |
| 2025-08-30 | Cloud9 vs NRG | [530911](https://www.vlr.gg/530911) | 3 | 61 | 61 | 0 |

## Differences, as they are

- Cloud9 vs FURIA (2025-07-18): game 1 round 1: winner True side True type True plant False (ours timeExpired furia, vlr timeExpired furia)
- Cloud9 vs FURIA (2025-07-18): game 1 round 14: winner True side True type False plant True (ours bombDefused cloud9, vlr opponentEliminated cloud9)
- Cloud9 vs FURIA (2025-07-18): game 1 round 15: winner True side True type False plant False (ours opponentEliminated cloud9, vlr bombDefused cloud9)
- Cloud9 vs FURIA (2025-07-18): game 1 round 16: winner True side True type False plant True (ours bombDefused cloud9, vlr opponentEliminated cloud9)
- Cloud9 vs FURIA (2025-07-18): game 1 round 19: no fact or no vlr round

## Game order

- Cloud9 vs NRG (2025-08-30): our game 1 (haven) is vlr game 3; our game 2 (corrode) is vlr game 1; our game 3 (lotus) is vlr game 2. The feed numbers the games in a different order from the public page; we matched games by map.

## How to repeat it

`python tools/outside_check.py` reads the private work cache made by `python serve.py --prepare-public` (set `STL_DATA_DIR` and `STL_WORK_DIR`), fetches each public page once and writes `docs/outside-check.json`.

## Notes

- The pages are public results written by the vlr.gg staff and community. We did not write them.
- "How the round ended" is the one place the two records can word things differently (for example a round after a defuse that ends with all attackers eliminated). Every such round is listed above.

