"""Verify rendered limit badges, optical numeral alignment and pocket closure."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from validate_browser import fund, click, fit
from validate_table_preferences_browser import preferences, set_preferences, history, roll

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")
BADGES = json.loads((Path(__file__).resolve().parents[1] / "tests/fixtures/wager-badges.json").read_text())

NUMERALS = """() => [...document.querySelectorAll('.number-cell strong')].map(e => {
  const style = getComputedStyle(e);
  const canvas = document.createElement('canvas').getContext('2d');
  canvas.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ');
  const metrics = canvas.measureText(e.textContent);
  const probe = document.createElement('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  e.append(probe);
  const scale = e.getBoundingClientRect().height / e.offsetHeight;
  const base = probe.getBoundingClientRect().top;
  const cell = e.parentElement.getBoundingClientRect();
  const center = (cell.top + cell.bottom) / 2;
  const ink = base + (metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent) * scale / 2;
  probe.remove();
  return [e.textContent, (ink - center) / scale];
})"""

def check_badges(page, point):
    if point is not None:
        page.get_by_role("button", name="Select 5 token denomination").click()
        click(page, "field")
        roll(page, point // 2, point - point // 2)
    page.locator(".wager-limit-toggle").click()
    observed = {}
    for tab in ("HARDWAYS & PROPS", "HOP BETS"):
        page.get_by_role("tab", name=tab).click()
        rows = page.locator(".bet-zone:visible").evaluate_all("""nodes => nodes.map(e =>
          [e.dataset.bet, [...e.querySelectorAll('.limit-minimum,.limit-maximum,.limit-return')].map(n=>n.textContent)])""")
        observed.update(dict(rows))
    expected = dict(BADGES)
    if point is not None:
        expected["pass-odds"] = BADGES[f"come-{point}-odds"]
        expected["dont-pass-odds"] = BADGES[f"dont-come-{point}-odds"]
    assert observed == expected, [(key, observed.get(key), expected.get(key)) for key in expected if observed.get(key) != expected[key]]
    print(f"PASS all {len(observed)} badge triplets, {'come-out' if point is None else 'point '+str(point)}", flush=True)

def check_pocket(page):
    fund(page)
    set_preferences(page, True)
    previous = history(page)
    page.get_by_role("button", name="Pocket All Game Tokens").click()
    assert page.locator(".pocket-dialog[open]").count() == 1
    page.clock.fast_forward(20000)
    assert not page.locator(".attract-screen").count()
    page.clock.fast_forward(11000)
    page.locator(".attract-screen").wait_for()
    assert page.locator(".pocket-dialog[open]").count() == 1
    assert page.locator(".attract-content h2").inner_text() == "ADD TOKENS TO PLAY"
    assert page.locator(".attract-content p").inner_text() == "Select My Pocket to get started."
    preferences(page, True, False, 1, "classic", False)
    assert history(page) == previous
    page.get_by_role("button", name="Stage 5 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    assert not page.locator(".attract-screen").count()
    play = page.locator(".play-now")
    assert play.evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(89, 77, 112)"
    play.hover()
    page.clock.fast_forward(500)
    assert play.evaluate("e => getComputedStyle(e).color") == "rgb(107, 73, 50)"
    page.get_by_role("button", name="Close pocket").click()
    working = page.locator(".working-toggle")
    before = working.bounding_box()
    assert working.evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(89, 77, 112)"
    assert page.locator(".working-readout strong").evaluate("e => getComputedStyle(e).color") == "rgb(205, 163, 154)"
    working.click()
    page.mouse.move(1, 1)
    page.clock.fast_forward(500)
    assert working.bounding_box() == before
    assert working.evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(48, 60, 53)"
    assert page.locator(".working-readout strong").evaluate("e => getComputedStyle(e).color") == "rgb(165, 195, 170)"
    print("PASS pocket-all closure without dismissing My Pocket, reset preferences, retained history, funding, hover and working colors", flush=True)

if __name__ == "__main__":
    with sync_playwright() as pw:
        opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**opts)
        for point in (None, 4, 5, 6, 8, 9, 10):
            page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            page.goto(URL)
            fund(page)
            page.locator(".odds-suggestions-toggle").click()
            check_badges(page, point)
            page.close()
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, reduced_motion="reduce")
        page.clock.install()
        page.goto(URL)
        check_pocket(page)
        for w,h in [(1920,1080),(1366,768),(800,600)]:
            fit(page,w,h)
            values = page.evaluate(NUMERALS)
            print(f"Numeral ink center offsets {w}x{h} (logical CSS px): {values}", flush=True)
            assert len(values) == 6 and all(abs(offset) <= 1.5 for _, offset in values), values
        browser.close()
