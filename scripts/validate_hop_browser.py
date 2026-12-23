"""Validate specialty tabs, all occupied regions, and ledger interactions in Chromium."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, GEOMETRY, fund, click, fit

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

def stable_frame(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")

def geometry(page):
    return page.locator(
        ".app-shell,.machine,.upper-deck,.surface,.table-main,.propositions,.specialty-panel,.specialty-tabs,.control-deck,.win-display,.table-main .bet-zone"
    ).evaluate_all("(els) => els.map(e => { const r=e.getBoundingClientRect(); return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100); })")

def choose_tab(page, tab):
    page.get_by_role("tab", name=tab).click()
    stable_frame(page)

def counter(page, tab):
    return page.locator(f"#specialty-tab-{tab} strong").inner_text()

def arm(page, a, b):
    page.keyboard.press("Control+Shift+D")
    page.locator(".dev-dialog").wait_for()
    for die, face in ((1,a),(2,b)):
        button = page.get_by_role("button", name=f"Die {die}: {face}")
        if button.get_attribute("aria-pressed") != "true":
            button.click()
    page.get_by_role("button", name="ARM", exact=True).click()
    page.locator(".dev-dialog").wait_for(state="detached")

with sync_playwright() as pw:
    options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**options)
    page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    fund(page)
    click(page, "horn")
    assert page.locator(".win-display").inner_text().find("4 tokens") >= 0
    assert page.locator('[data-bet="horn"] .token-value').inner_text() == '1'
    assert page.locator('.roll').is_disabled()
    page.get_by_role('button', name='Clear Last Bet').click()
    page.get_by_role("button",name="Select 5 token denomination").click()
    click(page,"horn")
    page.get_by_role("button",name="Select 1 token denomination").click()
    for bet in ("hard-4","hard-6","hard-8","hard-10","horn-2","horn-3","horn-11","horn-12","any-seven","any-craps","c-and-e",
                "pass","field","big-6","big-8","bonus-small","bonus-all","bonus-tall","place-4","buy-5","lay-10"):
        click(page,bet)
    assert counter(page,"classic") == "12.00"
    before = geometry(page)
    choose_tab(page,"HOP BETS")
    assert geometry(page) == before
    hop_ids = page.locator(".hop-panel .bet-zone").evaluate_all("(els)=>els.map(e=>e.dataset.bet)")
    assert len(hop_ids) == 17
    empty_hop_layout = page.locator(".hop-panel .bet-zone").evaluate_all("(els)=>els.map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    for bet in hop_ids:
        click(page,bet)
    assert counter(page,"hop") == "17.00"
    assert page.locator(".hop-panel .token-off").count() == 0
    assert empty_hop_layout == page.locator(".hop-panel .bet-zone").evaluate_all("(els)=>els.map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    assert geometry(page) == before
    for width,height in VIEWPORTS:
        fit(page,width,height)
        page.mouse.move(0,0)
        assert not page.evaluate(GEOMETRY), (width,height,page.evaluate(GEOMETRY))
        frame = geometry(page)
        choose_tab(page,"HARDWAYS & PROPS")
        assert geometry(page) == frame, (width,height,"classic shifted")
        assert not page.evaluate(GEOMETRY), (width,height,page.evaluate(GEOMETRY))
        choose_tab(page,"HOP BETS")
        assert geometry(page) == frame, (width,height,"hop shifted")
        print(f"PASS both occupied specialty views, unchanged geometry {width}x{height}",flush=True)
    page.set_viewport_size({"width":1440,"height":900})
    stable_frame(page)
    page.get_by_role("button",name="Turn on bets").click()
    assert counter(page,"classic") == "16.00"
    assert counter(page,"hop") == "17.00"
    page.get_by_role("button",name="Turn off bets").click()
    assert counter(page,"classic") == "12.00"
    assert counter(page,"hop") == "17.00"
    # Clear the most recent hidden/visible stake using shared state.
    choose_tab(page,"HARDWAYS & PROPS")
    page.get_by_role("button",name="Clear Last Bet").click()
    assert counter(page,"hop") == "16.00"
    page.get_by_role("button",name="Clear All Bets").click()
    assert counter(page,"classic") == counter(page,"hop") == "0.00"
    assert page.locator(".game-tokens strong").inner_text() == "100.00"
    # Settle hidden classic bets while staying on the Hop view.
    click(page,"any-seven")
    choose_tab(page,"HOP BETS")
    click(page,"hop-1-6")
    click(page,"hop-2-5")
    arm(page,6,1)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.last-win strong').textContent === '19.00'")
    assert page.locator("#specialty-tab-hop").get_attribute("aria-selected") == "true"
    assert counter(page,"hop") == counter(page,"classic") == "1.00"
    assert page.locator(".game-tokens strong").inner_text() == "116.00"
    assert page.locator(".roll").is_disabled()
    # Hidden winning stake and visible stake both pocketable.
    page.get_by_role("button",name="Pocket All Game Tokens").click()
    assert page.locator(".pocket-balances strong").first.inner_text() == "118.00"
    page.get_by_role("button",name="Stage 5 tokens").click()
    page.get_by_role("button",name="Add Tokens").click()
    page.get_by_role("button",name="PLAY NOW").click()
    assert page.locator("#specialty-tab-hop").get_attribute("aria-selected") == "true"
    click(page,"pass")
    click(page,"hop-1-6")
    click(page,"hop-2-5")
    arm(page,3,3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.last-bet strong').textContent === '3.00' && document.querySelector('[data-bet=pass] .token-lock')")
    assert page.locator(".total-wager strong").inner_text() == "1.00"
    assert page.locator(".roll").is_enabled()
    click(page,"buy-8")
    assert page.locator(".roll").is_disabled()
    page.get_by_role("button",name="Turn off bets").click()
    assert page.locator(".roll").is_enabled()
    assert page.locator(".total-wager strong").inner_text() == "1.00"
    page.get_by_role("button",name="Clear Last Bet").click()
    assert page.locator(".roll").is_enabled()
    arm(page,3,3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.last-win strong').textContent === '1.00'")
    assert page.locator(".roll").is_disabled()
    assert page.locator("#specialty-tab-hop").get_attribute("aria-selected") == "true"
    assert not errors, errors
    browser.close()
print("PASS HOP accounting, working counters, hidden settlement and persistent tab selection")
