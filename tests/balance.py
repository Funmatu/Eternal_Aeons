"""Run from repo root. See BALANCE.md."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
out = root / "results"
out.mkdir(exist_ok=True)
html = Path(os.getenv("HTML", root.parent / "index.html")).resolve()


def run(browser, mode, seed=42, **params):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(f"""
        window.requestAnimationFrame = () => 0;
        window.reseed = n => {{
            let x = n >>> 0;
            Math.random = () => (x = (Math.imul(1664525,x)+1013904223)>>>0)/4294967296;
        }};
        reseed({seed});
    """)
    page.goto(f"{html.as_uri()}?seed={seed}&noGPU")
    page.evaluate((root / "setup.js").read_text(), params)
    data = page.evaluate((root / (mode + ".js")).read_text(), params)
    assert not errors, errors
    page.close()
    return data


def save(name, data):
    (out / (name + ".json")).write_text(json.dumps(data, ensure_ascii=False,
        separators=(",", ":"), allow_nan=False).replace("},{", "},\n{") + "\n")
    print(name, flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    for mode in sys.argv[1:] or ["catalog", "mechanics", "probe", "battle", "contact", "economy"]:
        if mode == "contact":
            rows = [run(browser, mode, seed, flip=flip, mixed=mixed)
                    for seed in [42, 73] for mixed in [False, True] for flip in [False, True]]
            save(mode, rows)
        elif mode == "economy":
            rows = []
            for seed in [42, 73]:
                for case in [{}, {"common": True}, {"pair": [2, 3]},
                             {"pair": [0, 4], "policies": ["TURTLE", "RUSHER"], "era": 3, "port": 4},
                             {"pair": [0, 4], "policies": ["TURTLE", "RUSHER"], "era": 3},
                             {"pair": [0, 4], "policies": ["RUSHER", "TURTLE"], "era": 3}]:
                    row = run(browser, mode, seed, **case)
                    if seed == 42 and not case:
                        assert row == run(browser, mode, seed, **case)
                    rows.append(row)
                    print(seed, case, row["outcome"], flush=True)
            save(mode, rows)
        else:
            data = run(browser, mode)
            assert data == run(browser, mode), "non-reproducible " + mode
            if mode == "probe" and not os.getenv("PREFIX"):
                assert all(s["ranks"][0]["can"] for s in data["scores"])
                assert [r["counts"] for r in data["firstOrders"]] == [{"biplane": 32}, {"mbt": 32}]
                assert data["splash"] == {"war_elephant": [24, 15.6, 0, 0, 0, 0],
                                          "fire_lance": [28.8, 18.72, 0, 0, 0, 0]}
            save(os.getenv("PREFIX", "") + mode, data)
    browser.close()
