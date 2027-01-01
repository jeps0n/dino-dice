"""Verify the Place courtesy with ordinary controls and real payout animations."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import fund, click, TOKEN_FACE_GEOMETRY
from validate_mobile_browser import FALLBACK, IPHONE

URL = os.getenv("DINO_DICE_URL", "http://localhost:4173/")

def roll(page, face):
    # A test-only deterministic source; the live game still calls rollDice.
    page.evaluate("(face) => Math.random = () => (face - .5) / 6", face)
    page.locator(".roll").click()

def check(browser, size, mobile, kind, working):
    options = {"viewport": {"width": size[0], "height": size[1]}}
    if mobile:
        options.update(user_agent=IPHONE, is_mobile=True, has_touch=True, device_scale_factor=1)
    page = browser.new_page(**options)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if mobile:
        page.add_init_script(FALLBACK)
    page.goto(URL)
    fund(page)
    page.get_by_role("button", name="Odds Suggestions").click()
    page.get_by_role("button", name="Select 5 token denomination").click()
    click(page, "pass")
    roll(page, 2)
    page.locator(".puck.on").wait_for()
    page.locator(".roll").wait_for()
    click(page, "place-6")
    click(page, "place-8")
    click(page, kind)
    if not working:
        page.get_by_role("button", name="Turn Off Bets").click()
    page.get_by_role("button", name="Show wager limits").click()
    place = page.locator('[data-bet="place-6"]')
    assert place.locator(".limit-return").inner_text() == "520"
    page.get_by_role("button", name="Show wager limits").click()
    selector = ".app-shell,.machine,.surface,.upper-deck,.control-deck,.bet-zone,.win-display"
    def geometry():
        return page.locator(selector).evaluate_all("(es)=>es.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})")
    before = geometry()
    stake_box = place.locator(".wager-token").bounding_box()
    roll(page, 3)
    pay = page.locator(".payment-layer")
    pay.wait_for()
    assert page.locator(".payment-stake").count() == 1
    assert page.locator(".payment-chip:not(.payment-stake)").count() == (1 if working else 0)
    stake = page.locator(".payment-stake").bounding_box()
    assert max(abs(stake[k] - stake_box[k]) for k in ("x", "y", "width", "height")) < 1, (stake, stake_box)
    assert not page.evaluate(TOKEN_FACE_GEOMETRY), page.evaluate(TOKEN_FACE_GEOMETRY)
    label = "Come" if kind == "come" else "Don't Come"
    message = f"Place bet returned as {label} bet moves to 6."
    page.wait_for_function("message => document.querySelector('.win-display').textContent === message", arg=message)
    assert page.locator(".win-display").get_attribute("data-tone") == "guidance"
    assert page.locator(".win-display").evaluate("""e => {
      const t=e.querySelector('.table-message'), a=e.getBoundingClientRect(), b=t.getBoundingClientRect();
      return b.left >= a.left-.5 && b.right <= a.right+.5 && b.top >= a.top-.5 && b.bottom <= a.bottom+.5;
    }""")
    assert not place.locator(".wager-token").count()
    assert page.locator(f'[data-bet="{kind}-6"] .token-value').inner_text() == "5"
    assert page.locator('[data-bet="place-8"] .token-value').inner_text() == "5"
    assert page.locator(".last-win strong").inner_text() == ("10.83" if working else "0.00")
    assert page.locator(".game-tokens strong").inner_text() == ("90.83" if working else "85.00")
    assert page.locator(".total-wager strong").inner_text() == ("15.00" if working else "10.00")
    after = geometry()
    assert len(before) == len(after)
    assert max(abs(x-y) for a,b in zip(before,after) for x,y in zip(a,b)) < .5
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight")
    page.get_by_role("button", name="Show wager limits").click()
    assert place.locator(".limit-return").inner_text() == "280"
    page.get_by_role("button", name="Show wager limits").click()
    click(page, "place-6")
    assert place.locator(".token-value").inner_text() == "5"
    assert not errors, errors
    print(f"PASS {size} {kind} {'working' if working else 'OFF'} placement, payout, messaging, geometry and redeposit", flush=True)
    page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        try:
            for size, mobile in [((1440, 900), False), ((844, 390), True), ((390, 844), True)]:
                for kind, working in [("come", True), ("dont-come", False)]:
                    check(browser, size, mobile, kind, working)
        finally:
            browser.close()
