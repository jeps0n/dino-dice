"""Live Chromium checks of minimums, animation, geometry and exhaustion."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, GEOMETRY, TOKEN_FACE_GEOMETRY, fund, click, fit, dismiss_odds

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

def geometry(page):
    return page.locator(".app-shell,.machine,.surface,.upper-deck,.control-deck,.roll,.game-tokens,.total-wager,.specialty-panel").evaluate_all(
        "(els) => els.map(e => {const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})")

def arm(page, a, b):
    dismiss_odds(page)
    page.keyboard.press("Control+Shift+D")
    page.locator(".dev-dialog").wait_for()
    actions = page.locator(".dev-arm").bounding_box()
    assert actions["width"] < page.locator(".dev-actions").bounding_box()["width"] * .51
    for die, face in ((1, a), (2, b)):
        button = page.get_by_role("button", name=f"Die {die}: {face}")
        if button.get_attribute("aria-pressed") != "true":
            button.click()
    page.get_by_role("button", name="ARM", exact=True).click()
    page.locator(".dev-dialog").wait_for(state="detached")

def ready(page):
    page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
    dismiss_odds(page)

if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        fund(page)
        for stake in range(1, 5):
            click(page, "horn")
            assert page.locator('[data-bet="horn"] .token-value').inner_text() == str(stake)
            assert page.locator(".roll").is_enabled() == (stake == 4)
            assert page.locator(".token-minimum").count() == (stake < 4)
        page.get_by_role("button", name="Clear Last Bet").click()
        assert page.locator(".roll").is_disabled()
        page.get_by_role("button", name="Clear All Bets").click()
        page.get_by_role("tab", name="HOP BETS").click()
        for id in ("hop-1-6", "hop-2-5", "hop-3-4"):
            click(page, id)
        for width, height in VIEWPORTS:
            fit(page, width, height)
            assert not page.evaluate(GEOMETRY), (width, height, page.evaluate(GEOMETRY))
            before = geometry(page)
            page.get_by_role("tab", name="HARDWAYS & PROPS").click()
            assert geometry(page) == before
            assert not page.evaluate(GEOMETRY), (width, height, page.evaluate(GEOMETRY))
            page.get_by_role("tab", name="HOP BETS").click()
            assert geometry(page) == before
            print(f"PASS fixed tabs and occupied hop geometry {width}x{height}", flush=True)
        fit(page, 1440, 900)
        page.get_by_role("button", name="Clear Last Bet").click()
        page.get_by_role("button", name="Clear All Bets").click()
        page.get_by_role("tab", name="HARDWAYS & PROPS").click()
        click(page, "field")
        click(page, "pass")
        click(page, "big-8")
        arm(page, 4, 4)
        page.locator(".roll").click()
        ready(page) # This may return after the complete presentation; establish point first.
        click(page, "buy-9")
        click(page, "place-9")
        click(page, "field")
        arm(page, 4, 5)
        before = geometry(page)
        page.locator(".roll").click()
        page.locator(".payment-layer").wait_for()
        assert page.locator(".payment-chip").count() == 5
        assert page.locator(".payment-stake .wager-chip-face").count() > 0
        assert page.locator(".payment-chip:not(.payment-stake) .profit-chip-face").count() > 0
        assert not page.evaluate(TOKEN_FACE_GEOMETRY), page.evaluate(TOKEN_FACE_GEOMETRY)
        assert page.locator(".roll").is_disabled()
        assert page.locator(".pocket-access").is_disabled()
        page.wait_for_timeout(900)
        assert geometry(page) == before
        assert page.locator(".win-display").evaluate("e=>e.getBoundingClientRect().height > e.offsetHeight * 1.7")
        assert page.locator(".win-display").evaluate("e=>e.getBoundingClientRect().right < document.querySelector('.game-tokens').getBoundingClientRect().left")
        assert page.locator(".payment-chip").count() == 5
        assert page.locator(".payment-stake .wager-chip-face").count() > 0
        assert page.locator(".payment-chip:not(.payment-stake) .profit-chip-face").count() > 0
        assert not page.evaluate(TOKEN_FACE_GEOMETRY), page.evaluate(TOKEN_FACE_GEOMETRY)
        page.wait_for_function("document.querySelector('.win-display').textContent === ''")
        assert geometry(page) == before
        assert page.locator(".last-win strong").inner_text() == "5.85"
        assert page.locator(".game-tokens strong").inner_text() == "100.85"
        assert not page.locator('[data-bet="buy-9"] .wager-token').count()
        assert page.locator('[data-bet="place-9"] .wager-token').count() == 1
        assert not errors, errors
        print("PASS synchronized physical payout, count-up and fixed geometry", flush=True)
        # Test the active-session grace period with a locked Pass stake and no
        # spendable balance, then let the countdown finish with Pocket open.
        page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
        page.clock.install()
        page.goto(URL)
        fund(page)
        click(page, "pass")
        click(page, "field")
        click(page, "field")
        arm(page, 3, 3)
        page.locator(".roll").click()
        page.wait_for_function("!!document.querySelector('[data-bet=pass] .token-lock')")
        dismiss_odds(page)
        page.get_by_role("button", name="Pocket All Game Tokens").click()
        page.get_by_role("button", name="Close pocket").click()
        assert page.locator(".game-tokens strong").inner_text() == "0.00"
        assert page.locator(".roll").is_enabled()
        arm(page, 3, 4)
        page.locator(".roll").click()
        page.wait_for_function("document.querySelector('.roll-announcement').textContent === 'OUT'")
        assert not page.locator(".attract-screen").count()
        page.clock.fast_forward(21000)
        page.wait_for_function("document.querySelector('.win-display').textContent.includes('Table session closes')")
        pocket = page.get_by_role("button", name="My Pocket", exact=True)
        pocket.click()
        page.locator(".pocket-dialog[open]").wait_for()
        page.wait_for_timeout(100)
        page.clock.fast_forward(20000)
        page.locator(".attract-screen").wait_for()
        assert page.locator(".pocket-dialog[open]").count() == 1
        page.get_by_role("button", name="Close pocket").click()
        assert page.locator(".roll-announcement").inner_text() == "OUT"
        print("PASS exhausted session grace, locked-only roll and closure with pocket open", flush=True)
        browser.close()
