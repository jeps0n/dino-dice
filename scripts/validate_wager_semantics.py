"""Drive working totals, locked exceptions and clearing through the actual UI."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, GEOMETRY, fund, click, fit, dismiss_odds
from validate_payments_browser import arm, geometry, ready

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")

def total(page, amount, enabled):
    assert page.locator(".total-wager strong").inner_text() == f"{amount:.2f}"
    assert page.locator(".roll").is_enabled() == enabled

def balance(page, amount):
    assert page.locator(".game-tokens strong").inner_text() == f"{amount:.2f}"

def roll(page, a, b, dismiss=True):
    arm(page, a, b)
    page.locator(".roll").click()
    page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
    if dismiss:
        dismiss_odds(page)

def clear(page, kind):
    page.get_by_role("button", name=f"Clear {kind} Bet" + ("s" if kind == "All" else ""), exact=True).click()

if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        fund(page)
        fit(page, 1440, 900)
        frame = geometry(page)

        click(page,"place-6")
        click(page,"place-8")
        total(page,0,False)
        balance(page,98)
        clear(page,"Last")
        assert page.locator('[data-bet="place-6"] .token-off').count() == 1
        assert page.locator('[data-bet="place-8"] .wager-token').count() == 0
        clear(page,"All")
        balance(page,100)
        assert page.get_by_role("button",name="Clear All Bets").is_disabled()

        click(page,"pass")
        click(page,"field")
        click(page,"field")
        total(page,3,True)
        roll(page,2,3)
        assert page.locator('[data-bet="pass"] .token-lock').count() == 1
        total(page,1,True)
        click(page,"buy-6")
        total(page,2,False)
        page.get_by_role("button",name="Turn off bets").click()
        total(page,1,True)
        click(page,"buy-8")
        click(page,"hard-4")
        click(page,"hard-10")
        total(page,1,True)
        balance(page,93)
        assert page.locator(".token-off").count() == 4
        assert page.locator(".win-display").inner_text() == ""
        for width,height in VIEWPORTS:
            fit(page,width,height)
            total(page,1,True)
            assert not page.evaluate(GEOMETRY), (width,height,page.evaluate(GEOMETRY))
            print(f"PASS mixed OFF and locked exposure {width}x{height}",flush=True)
        fit(page,1440,900)
        assert geometry(page) == frame
        page.get_by_role("button",name="Turn on bets").click()
        total(page,5,True)
        page.get_by_role("button",name="Turn off bets").click()
        total(page,1,True)
        clear(page,"Last")
        total(page,1,True)
        clear(page,"All")
        total(page,1,True)
        assert page.get_by_role("button",name="Clear All Bets").is_disabled()
        assert page.locator(".reset-point").count() == 0
        balance(page,97)

        # Recreate the traveling COME + OFF odds + removable PASS scenario.
        click(page,"come")
        click(page,"field")
        total(page,3,True)
        roll(page,4,5,dismiss=False)
        dialog = page.locator(".odds-dialog[open]")
        dialog.wait_for()
        dialog.get_by_role("button",name="3 times odds, 3 tokens").click()
        assert page.locator('[data-bet="come-9"] .token-lock').count() == 1
        total(page,5,True)
        roll(page,2,3)
        total(page,2,False)
        assert page.locator('[data-bet="come-9-odds"] .token-off').count() == 1
        assert page.locator(".last-bet strong").inner_text() == "5.00"
        assert page.locator(".win-display").inner_text() == "Rolling requires at least 3 tokens in working bets."
        clear(page,"All")
        total(page,1,True)
        assert page.locator('[data-bet="come-9"] .token-lock').count() == 1
        assert page.locator('[data-bet="come-9-odds"] .wager-token').count() == 0
        assert page.get_by_role("button",name="Clear All Bets").is_disabled()
        assert geometry(page) == frame
        assert not errors, errors
        browser.close()
        print("PASS working meter, placement inheritance, clearing, locked exceptions, traveling odds and Last Bet",flush=True)
