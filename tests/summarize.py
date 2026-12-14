"""Summarize matched battles. Each independent seed contributes one bounded observation."""
import csv
import json
import math
from collections import Counter
from pathlib import Path
from statistics import median

root = Path(__file__).resolve().parent / "results"


def read(name):
    return json.loads((root / f"{name}.json").read_text())


def summary(row):
    games = row["games"]
    outcomes = Counter(g["result"] for g in games)
    seeds = {g["seed"] for g in games}
    assert len(games) == 2 * len(seeds)
    assert len({(g["seed"], g["flip"]) for g in games}) == len(games)
    count = len(games) - outcomes["NA"]
    assert count in (0, len(games))
    wins = outcomes["A"] / count if count else None
    # Hoeffding bound on seed-level mean of the two A-win indicators.
    delta = math.sqrt(math.log(40) / (2 * len(seeds)))
    times = [g["t"] for g in games if g["result"] in ("A", "B", "draw")]
    a, b = [sum(g["lost"][i] for g in games if "lost" in g) for i in range(2)]
    return {**{k: row[k] for k in ("test", "a", "b", "lower", "era", "map", "gap", "spacing")},
            "unitsA": "+".join(dict.fromkeys(row["A"])), "unitsB": "+".join(dict.fromkeys(row["B"])),
            "nSeeds": len(seeds), **{k: outcomes[k] for k in ("A", "B", "draw", "timeout", "NA")},
            "pA": wins, "lo95": round(max(0, wins-delta), 4) if count else None,
            "hi95": round(min(1, wins+delta), 4) if count else None,
            "lossB_over_A": round(b/a, 4) if a else None,
            "medianDecision": median(times) if times else None}


rows = read("battle")
base = read("base-battle")
assert len(rows) == len(base)
assert sum(r["test"] == "common" for r in rows) == 70
for x, y in zip(rows, base):
    assert {k: v for k, v in x.items() if k != "games"} == {k: v for k, v in y.items() if k != "games"}
    assert [(g["seed"], g["flip"]) for g in x["games"]] == [(g["seed"], g["flip"]) for g in y["games"]]
    assert "death_star" not in x["A"] + x["B"]
with (root / "summary.csv").open("w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=summary(rows[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(map(summary, rows))
for name in dict.fromkeys(r["test"] for r in rows):
    print(name, Counter(g["result"] for r in rows if r["test"] == name for g in r["games"]))
