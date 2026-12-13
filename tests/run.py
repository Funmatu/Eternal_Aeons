"""python tests/run.py  (pip install playwright && playwright install chromium)"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    for flags in ("", "&noGPU&noWasm"):
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # No wall clock advancement during the scenarios.
        page.add_init_script("window.requestAnimationFrame = () => 0")
        page.goto((root.parent / "index.html").as_uri() + "?seed=42" + flags)
        page.evaluate("Game.paused=true; document.querySelector('#btn-start').click()")
        page.wait_for_function("Game.started", timeout=120000, polling=200)
        print(page.evaluate((root / "scenarios.js").read_text()))
        assert not errors, errors
        page.close()
    browser.close()
