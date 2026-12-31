"""Exercise every visible wager target in both table phases and verify click feedback."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import fund
from validate_payments_browser import arm

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")

with sync_playwright() as pw:
    opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
    page.goto(URL)
    fund(page)
    page.wait_for_function("document.querySelector('.game-tokens strong').textContent==='100.00'")
    page.locator(".odds-suggestions-toggle").click()
    for phase in ("come-out", "point-on"):
        if phase == "point-on":
            page.get_by_role("button",name="Select 5 token denomination").click()
            page.locator('[data-bet="field"]').click()
            arm(page,4,4)
            page.locator(".roll").click()
            page.locator('.number-column[data-point="8"] .number-cell.marked').wait_for()
            page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
            page.get_by_role("button",name="Select 1 token denomination").click()
        ids = set()
        for tab in ("HARDWAYS & PROPS", "HOP BETS"):
            page.get_by_role("tab",name=tab).click()
            entries = page.locator(".bet-zone:visible").evaluate_all("nodes=>nodes.map(e=>e.dataset.bet)")
            for id in entries:
                if id in ids: continue
                ids.add(id)
                zone = page.locator(f'[data-bet="{id}"]')
                feedback = zone.get_attribute("aria-description")
                before = page.locator(".game-tokens strong").inner_text()
                zone.click(force=True)
                page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
                if feedback:
                    assert page.locator(".win-display").inner_text() == feedback, (phase,id,feedback,page.locator(".win-display").inner_text())
                    assert page.locator(".game-tokens strong").inner_text() == before
                    assert zone.locator(".wager-token").count() == 0
                else:
                    assert zone.locator(".wager-token").count() == 1, (phase,id)
                    assert page.locator(".game-tokens strong").inner_text() != before
                    page.get_by_role("button",name="Clear Last Bet").click()
                    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
                    assert zone.locator(".wager-token").count() == 0
                    assert page.locator(".game-tokens strong").inner_text() == before
        assert len(ids) == 83, (phase,len(ids))
        print(f"PASS {phase}: all {len(ids)} actual wager targets, exact rejection feedback and accepted debit/refund",flush=True)
    browser.close()
