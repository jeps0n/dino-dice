"""Verify the attract overlay, rolling display, and completed-roll metrics in Chromium."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

with sync_playwright() as pw:
    opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    attract = page.locator(".attract-screen")
    pocket = page.get_by_role("button", name="My Pocket", exact=True)
    metrics = page.locator(".previous-roll-metric strong")
    win = page.locator(".win-display")
    geometry = lambda: page.locator(".machine, .surface, .upper-deck, .control-deck, .roll, .chip-picker, .total-wager, .working-control").evaluate_all(
        "(nodes) => nodes.map(e => {const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})"
    )
    attract.wait_for()
    before = geometry()
    initial_faces = page.locator(".dice-pair").get_attribute("data-faces")
    assert all(1 <= int(face) <= 6 for face in initial_faces.split(","))
    assert page.locator(".roll-result strong").inner_text() == ""
    assert page.locator(".pocket-access").evaluate("e => e.classList.contains('needs-tokens')")
    assert attract.evaluate("e => getComputedStyle(e).backgroundColor") == "rgba(23, 25, 24, 0.97)"
    assert attract.get_by_text("ADD TOKENS TO PLAY").is_visible()
    assert attract.evaluate("e => e.querySelector('svg').innerHTML === document.querySelector('.brand svg').innerHTML")
    attract.click()
    assert attract.is_visible()
    page.keyboard.press("Control+Shift+D")
    assert page.locator(".dev-dialog").count() == 0
    page.keyboard.press("Tab")
    assert page.evaluate("!document.querySelector('.machine-content').contains(document.activeElement)")
    pocket.click()
    page.get_by_role("button", name="Close pocket").click()
    assert attract.is_visible()
    pocket.click()
    play = page.get_by_role("button", name="PLAY NOW")
    assert play.count() == 0
    heading = page.locator(".dialog-heading").bounding_box()
    close = page.get_by_role("button", name="Close pocket").bounding_box()
    page.get_by_role("button", name="Stage 5 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    assert not attract.is_visible()
    assert play.is_enabled()
    assert page.locator(".dialog-heading").bounding_box() == heading
    assert page.get_by_role("button", name="Close pocket").bounding_box() == close
    game = page.locator(".pocket-balances > div").nth(1).bounding_box()
    group = page.locator(".pocket-header-actions").bounding_box()
    assert abs(game["x"] - group["x"]) < .5 and abs(game["width"] - group["width"]) < .5
    page.get_by_role("button", name="Stage 1 tokens").click()
    assert play.is_disabled()
    page.get_by_role("button", name="Clear", exact=True).click()
    assert play.is_enabled()
    play.click()
    assert page.locator(".dice-pair").get_attribute("data-faces") == initial_faces
    assert page.locator(".roll-result strong").inner_text() == ""
    assert page.locator(".win-display").inner_text() == ""
    assert geometry() == before
    assert metrics.all_inner_texts() == ["0.00", "0.00"]
    for _ in range(3):
        page.locator('[data-bet="pass"]').click()
    for _ in range(2):
        page.locator('[data-bet="place-4"]').click()
    assert page.locator(".game-tokens strong").inner_text() == "0.00"
    assert not attract.is_visible(), "Committed OFF stakes still occupy the table"
    page.keyboard.press("Control+Shift+D")
    page.get_by_role("button", name="Die 1: 5").click()
    page.get_by_role("button", name="Die 2: 6").click()
    page.get_by_role("button", name="ARM", exact=True).click()
    page.locator(".dev-dialog").wait_for(state="detached")
    page.evaluate("""() => {
        window.winTrace = [];
        const observe = () => {
            const button = document.querySelector('.roll');
            const text = document.querySelector('.win-display').textContent;
            const row = [button.classList.contains('rolling-status'), text];
            if (JSON.stringify(row) !== JSON.stringify(window.winTrace.at(-1))) window.winTrace.push(row);
        };
        const observer = new MutationObserver(observe);
        observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true});
        observe();
    }""")
    page.locator(".roll").click()
    page.wait_for_function("window.winTrace.some(row => row[0] && row[1] === '')")
    page.wait_for_function("window.winTrace.some(row => row[1] === 'Win 3.00')")
    trace = page.evaluate("window.winTrace")
    assert any(text.startswith("Win ") and 0 <= float(text.split()[1]) < 3 for rolling, text in trace), trace
    assert metrics.all_inner_texts() == ["3.00", "3.00"]
    assert page.locator(".total-wager strong").inner_text() == "3.00"
    assert geometry() == before
    page.wait_for_function("document.querySelector('.win-display').textContent === ''")
    assert metrics.all_inner_texts() == ["3.00", "3.00"]
    page.get_by_role("button", name="Pocket All Game Tokens", exact=True).click()
    page.get_by_role("button", name="Close pocket").click()
    assert not attract.is_visible()
    page.wait_for_function("document.querySelector('.win-display').textContent.includes('Table session will close')", timeout=25000)
    attract.wait_for(timeout=12000)
    assert metrics.all_inner_texts() == ["3.00", "3.00"]
    assert geometry() == before
    page.reload()
    attract.wait_for()
    assert metrics.all_inner_texts() == ["0.00", "0.00"]
    assert not errors, errors
    browser.close()

print("PASS attract gate, exact egg, fixed geometry, count-up/hold, working snapshots and return to attract")
