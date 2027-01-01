"""Live convenience odds, shared status display, limits and meter geometry."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, fund, fit, click
from validate_payments_browser import arm, geometry

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

def roll(page, a, b):
    arm(page, a, b)
    page.locator(".roll").click()
    page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")

def offer(page):
    dialog = page.locator(".odds-dialog[open]")
    dialog.wait_for()
    return dialog

def balance(page):
    return page.locator(".game-tokens strong").inner_text()

with sync_playwright() as pw:
    opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install()
    page.add_init_script("""(() => {
      const schedule = window.setTimeout.bind(window);
      window.setTimeout = (callback, delay, ...args) => schedule(
        callback, window.holdOddsGeometry && delay === 6000 ? 60000 : delay, ...args
      );
    })()""")
    page.goto(URL)
    fund(page)
    click(page, "horn")
    assert page.locator(".token-minimum").inner_text() == "MIN 4"
    assert page.locator(".win-display").get_attribute("data-tone") == "warning"
    assert page.locator(".win-display").inner_text() == "The minimum Horn bet is 4 tokens."
    assert page.locator(".token-minimum").bounding_box()["y"] > page.locator(".token-value").bounding_box()["y"]
    assert page.locator(".feedback").count() == 0
    page.get_by_role("button", name="Clear Last Bet").click()

    for _ in range(3):
        click(page, "pass")
    before = geometry(page)
    page.evaluate("window.holdOddsGeometry = true")
    roll(page, 3, 3)
    dialog = offer(page)
    assert dialog.locator("h2").inner_text() == "Pass Line Odds"
    assert balance(page) == "97.00"
    # Check the dialog footprint across the supported viewport range.
    # The first offer has a test-only longer deadline for geometry checks.
    # Later offers use the actual six-second timeout.
    for width, height in VIEWPORTS:
        fit(page, width, height)
        assert dialog.evaluate("""e => {
          const r = e.getBoundingClientRect();
          const buttons = [...e.querySelectorAll('button')].map(b => b.getBoundingClientRect());
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
            buttons.every(b => Math.abs(b.width - b.height) < .2 && b.left >= r.left && b.right <= r.right);
        }"""), (width, height)
    fit(page, 1440, 900)
    page.evaluate("window.holdOddsGeometry = false")
    dialog.get_by_role("button", name="2 times odds, 6 tokens").click()
    assert balance(page) == "91.00"
    assert page.locator('[data-bet="pass-odds"] .token-value').inner_text() == "6"
    assert page.locator('.chip.selected').get_attribute("data-value") == "1"
    assert geometry(page) == before
    page.get_by_role("button", name="Clear Last Bet").click()
    assert balance(page) == "97.00"
    click(page, "pass-odds")
    assert balance(page) == "96.00"
    click(page, "come")
    roll(page, 4, 5)
    dialog = offer(page)
    assert dialog.locator("h2").inner_text() == "Come 9 Odds"
    before = balance(page)
    page.keyboard.press("Escape")
    assert balance(page) == before
    assert page.locator('[data-bet="come-9-odds"] .wager-token').count() == 0
    # The cabinet remains accessible; My Pocket declines the offer without a debit.
    click(page, "come")
    roll(page, 2, 3)
    dialog = offer(page)
    before = balance(page)
    assert page.evaluate("""() => {
      const veil = document.querySelector('.odds-veil').getBoundingClientRect();
      const machine = document.querySelector('.machine').getBoundingClientRect();
      const header = document.querySelector('.outer-header').getBoundingClientRect();
      return Math.max(...["left","right","top","bottom"].map(edge => Math.abs(veil[edge] - machine[edge]))) <= .5 &&
        header.bottom < veil.top;
    }""")
    page.get_by_role("button", name="My Pocket", exact=True).click()
    assert not page.locator(".odds-dialog[open]").count()
    pocket = page.locator(".pocket-dialog[open]")
    pocket.wait_for()
    assert pocket.evaluate("e => getComputedStyle(e, '::backdrop').backgroundColor") == "rgba(10, 16, 20, 0.97)"
    page.get_by_role("button", name="Close pocket").click()
    page.clock.fast_forward(6500)
    assert not page.locator(".odds-dialog[open]").count()
    assert balance(page) == before
    assert page.locator('[data-bet="come-5-odds"] .wager-token').count() == 0
    click(page, "dont-come")
    roll(page, 5, 5)
    dialog = offer(page)
    assert dialog.locator("h2").inner_text() == "Don’t Come 10 Odds"
    before = balance(page)
    page.clock.fast_forward(6500)
    dialog.wait_for(state="hidden")
    assert balance(page) == before
    assert page.locator('[data-bet="dont-come-10-odds"] .wager-token').count() == 0

    # New session: only the first shortcut is affordable.
    page.reload()
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 5 tokens").click()
    page.get_by_role("button", name="Stage 1 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="PLAY NOW").click()
    for _ in range(3):
        click(page, "dont-pass")
    roll(page, 3, 3)
    dialog = offer(page)
    assert dialog.get_by_role("button", name="1 times odds, 3 tokens").is_enabled()
    assert dialog.get_by_role("button", name="2 times odds, 6 tokens").is_disabled()
    assert dialog.get_by_role("button", name="3 times odds, 9 tokens").is_disabled()
    assert "Not enough Game Tokens." not in dialog.inner_text()
    assert dialog.get_by_role("button", name="2 times odds, 6 tokens").get_attribute("aria-description") == "Not enough Game Tokens."
    dialog.get_by_role("button", name="1 times odds, 3 tokens").click()
    assert balance(page) == "0.00"
    assert page.locator('[data-bet="dont-pass-odds"] .token-value').inner_text() == "3"
    page.reload()
    page.get_by_role("button", name="My Pocket", exact=True).click()
    for _ in range(3):
        page.get_by_role("button", name="Stage 1 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="PLAY NOW").click()
    for _ in range(3):
        click(page, "pass")
    roll(page, 3, 3)
    assert not page.locator(".odds-dialog[open]").count()
    assert page.locator(".roll").is_enabled()
    assert balance(page) == "0.00"
    assert not errors, errors
    page.close()
    browser.close()
print("PASS all four convenience prompts, affordability, dismissal, timeout, shared validation and no geometry shift")
