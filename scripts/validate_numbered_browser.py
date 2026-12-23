"""Verify final cent returns and numbered wager interaction in Chromium."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

with sync_playwright() as pw:
    options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**options)
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="PLAY NOW").click()

    def geometry():
        return page.locator(".machine,.surface,.upper-deck,.control-deck,.bet-zone,.ats-group").evaluate_all(
            "els => els.map(e => {const r=e.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]})")

    initial = geometry()
    assert page.locator(".ats-group small").count() == 0
    assert page.locator(".ats-numbers span").count() == 20

    def place(id):
        page.locator(f'[data-bet="{id}"]').click()

    def arm(a, b):
        page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
        page.keyboard.press("Control+Shift+D")
        page.get_by_role("button", name=f"Die 1: {a}").click()
        page.get_by_role("button", name=f"Die 2: {b}").click()
        page.get_by_role("button", name="ARM", exact=True).click()
        page.locator(".dev-dialog").wait_for(state="detached")

    def verify_roll(a, b, win, balance, wager):
        arm(a, b)
        page.locator(".roll").click()
        page.wait_for_function(
            "expected => document.querySelector('.last-win strong').textContent === expected", arg=win)
        assert page.locator(".game-tokens strong").inner_text() == balance
        assert page.locator(".total-wager strong").inner_text() == wager
        assert page.locator(".win-display").inner_text() == "Win " + win
        assert geometry() == initial
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight")

    for id in ("lay-5", "lay-9", "lay-10"):
        place(id)
        assert page.locator(f'[data-bet="{id}"] .token-off').count() == 0
    assert page.locator(".game-tokens strong").inner_text() == "97.00"
    verify_roll(3, 4, "4.74", "101.74", "0.00")

    for id in ("pass", "place-6", "buy-6"):
        place(id)
    assert page.locator(".roll").is_disabled()
    page.get_by_role("button", name="Turn on bets", exact=True).click()
    verify_roll(3, 3, "3.32", "102.06", "2.00")
    assert page.locator('[data-bet="place-6"] .wager-token').count() == 1
    assert page.locator('[data-bet="buy-6"] .wager-token').count() == 0
    assert page.locator('[data-bet="pass"] .token-lock').count() == 1
    assert not errors, errors
    browser.close()
print("PASS numbered settlement, single cent posting, finalized displays and stationary wager geometry")
