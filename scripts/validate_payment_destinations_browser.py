"""Compare all wager payout anchors with the original cabinet, in both specialty tabs."""
import math
import os
from playwright.sync_api import sync_playwright
from validate_browser import fund, click
from validate_mobile_browser import IPHONE, FALLBACK
from validate_payments_browser import arm, ready

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")
BASELINE = os.getenv("DINO_DICE_BASELINE_URL")
TABS = ("HARDWAYS & PROPS", "HOP BETS")
BONUS = ("bonus-small", "bonus-all", "bonus-tall")

CAPTURE = """async () => {
  const { BET_IDS } = await import('/src/game/bets.ts');
  const { capturePaymentGeometry } = await import('/src/presentation/paymentGeometry.ts');
  const { cabinetBounds } = await import('/src/layout/cabinetCoordinates.ts');
  const rect = e => {const r = cabinetBounds(e); return [r.left,r.top,r.right,r.bottom]};
  const center = e => {const r = cabinetBounds(e); return {x:r.x+r.width/2,y:r.y+r.height/2}};
  const temporary = [], visible = {}, regions = {};
  for(const id of BET_IDS) {
    const zone = document.querySelector('[data-bet="'+id+'"]');
    if(zone) {
      let chip = zone.querySelector('.wager-token');
      if(!chip) {
        chip = document.createElement('span'); chip.className = 'wager-token';
        zone.append(chip); temporary.push(chip);
      }
      visible[id] = center(chip);
      regions[id] = rect(zone.closest('.bonus-bone-wrap') || zone);
    } else {
      regions[id] = rect(document.querySelector(id.startsWith('hop-') ?
        '#specialty-tab-hop' : '#specialty-tab-classic'));
    }
  }
  const g = capturePaymentGeometry(BET_IDS);
  temporary.forEach(e=>e.remove());
  return {anchors:g.anchors, diameter:g.diameter, visible, regions,
    scroll:document.documentElement.scrollWidth>innerWidth+1 ||
           document.documentElement.scrollHeight>innerHeight+1};
}"""

def distance(a, b):
    return math.hypot(a["x"]-b["x"], a["y"]-b["y"])

def inside(position, rect, margin=0):
    x, y = position["x"], position["y"]
    left, top, right, bottom = rect
    return left+margin-.1 <= x <= right-margin+.1 and top+margin-.1 <= y <= bottom-margin+.1

def page_for(browser, url, width, height, mobile):
    options = dict(viewport={"width":width,"height":height}, reduced_motion="reduce")
    if mobile:
        options.update(is_mobile=True, has_touch=True, user_agent=IPHONE, device_scale_factor=1)
    page = browser.new_page(**options)
    if mobile:
        page.add_init_script(FALLBACK)
    page.goto(url)
    fund(page)
    return page

def check_destinations(browser):
    for width, height, mobile in [(1920,928,False),(1366,768,False),(800,600,False),
                                  (844,390,True),(390,844,True)]:
        page = page_for(browser, URL, width, height, mobile)
        base = page_for(browser, BASELINE, width, height, mobile) if BASELINE else None
        for tab in TABS:
            page.get_by_role("tab", name=tab).click()
            now = page.evaluate(CAPTURE)
            old = None
            if base:
                base.get_by_role("tab", name=tab).click()
                old = base.evaluate(CAPTURE)
                assert abs(now["diameter"]-old["diameter"]) < .1
            assert len(now["anchors"]) == 83 and not now["scroll"]
            hidden = 0
            for id, anchor in now["anchors"].items():
                assert all(math.isfinite(v) for p in anchor.values() for v in p.values()), id
                if id in now["visible"]:
                    assert distance(anchor["stake"], now["visible"][id]) < .1, id
                else:
                    hidden += 1
                    assert inside(anchor["stake"], now["regions"][id]), id
                    assert inside(anchor["profit"], now["regions"][id]), id
                if old:
                    assert distance(anchor["stake"], old["anchors"][id]["stake"]) < .1, id
                    if id not in BONUS:
                        assert distance(anchor["profit"], old["anchors"][id]["profit"]) < .1, id
                if id in BONUS:
                    assert inside(anchor["profit"], now["regions"][id], now["diameter"]/2), id
                    assert distance(anchor["stake"], anchor["profit"]) >= now["diameter"], id
            before = [round(distance(old["anchors"][id]["stake"], old["anchors"][id]["profit"]), 2)
                      for id in BONUS] if old else None
            after = [round(distance(now["anchors"][id]["stake"], now["anchors"][id]["profit"]), 2) for id in BONUS]
            print(f"PASS {width}x{height} {tab}: 83 anchors ({hidden} hidden), "
                  f"diameter={now['diameter']:.2f}, bonus separation {before} -> {after}", flush=True)
        page.close()
        if base:
            base.close()

def check_live_bonus(browser):
    page = page_for(browser, URL, 1440, 900, False)
    page.locator(".odds-suggestions-toggle").click()
    for id in (*BONUS, "big-6", "big-8", "big-8"):
        click(page, id)
    for a, b in [(1,1),(1,2),(2,2),(2,3),(3,3),(4,4),(4,5),(5,5),(5,6),(6,6)]:
        total = a+b
        arm(page,a,b)
        if total in (6,12):
            expected = ["bonus-small"] if total == 6 else ["bonus-all","bonus-tall"]
            anchors = page.evaluate("""async ids => {
              const {capturePaymentGeometry} = await import('/src/presentation/paymentGeometry.ts');
              return capturePaymentGeometry(ids);
            }""", expected)["anchors"]
            page.emulate_media(reduced_motion="no-preference")
            page.locator(".roll").click()
            page.locator(".payment-layer").wait_for()
            page.wait_for_timeout(850)
            chips = page.locator(".payment-chip").evaluate_all("""els => els.map(e=>{
              const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,
                size:r.width,stake:e.classList.contains('payment-stake')};
            })""")
            for id in expected:
                stake = min((c for c in chips if c["stake"]), key=lambda c: distance(c,anchors[id]["stake"]))
                profit = min((c for c in chips if not c["stake"]), key=lambda c: distance(c,anchors[id]["profit"]))
                assert distance(stake,anchors[id]["stake"]) < 1, (id,stake,anchors)
                assert distance(profit,anchors[id]["profit"]) < 1, (id,profit,anchors)
                assert distance(stake,profit) >= stake["size"], (id,stake,profit)
                print(f"PASS live {id}: separation {distance(stake,profit):.2f}px, diameter {stake['size']:.2f}px",flush=True)
            ready(page)
            page.emulate_media(reduced_motion="reduce")
        else:
            page.locator(".roll").click()
            ready(page)
    page.close()

def check_live_hidden_tabs(browser):
    for id, source_tab, active_tab, destination in [
        ("hop-3-3", TABS[1], TABS[0], "#specialty-tab-hop"),
        ("hard-6", TABS[0], TABS[1], "#specialty-tab-classic"),
    ]:
        page = page_for(browser, URL, 1440, 900, False)
        page.locator(".odds-suggestions-toggle").click()
        for _ in range(3):
            click(page, "big-8")
        page.get_by_role("tab", name=source_tab).click()
        click(page, id)
        if id == "hard-6":
            page.get_by_role("button", name="Turn on bets", exact=True).click()
        page.get_by_role("tab", name=active_tab).click()
        assert not page.locator(f'[data-bet="{id}"]').count()
        arm(page, 3, 3)
        page.emulate_media(reduced_motion="no-preference")
        page.locator(".roll").click()
        page.locator(".payment-layer").wait_for()
        page.wait_for_timeout(850)
        box = page.locator(destination).bounding_box()
        rect = [box["x"], box["y"], box["x"]+box["width"], box["y"]+box["height"]]
        profits = page.locator(".payment-chip:not(.payment-stake)").evaluate_all("""els => els.map(e=>{
          const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
        })""")
        assert len(profits) == 1 and inside(profits[0],rect), (id,profits,rect)
        assert page.get_by_role("tab", name=active_tab).get_attribute("aria-selected") == "true"
        ready(page)
        print(f"PASS live hidden {id} profit routed to {destination} without switching tabs",flush=True)
        page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**({"executable_path":os.environ["CHROMIUM_EXECUTABLE"]}
                                        if os.getenv("CHROMIUM_EXECUTABLE") else {}))
        check_destinations(browser)
        check_live_bonus(browser)
        check_live_hidden_tabs(browser)
        browser.close()
