"""Live checks for the point lifecycle, shared status badges and header geometry."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, GEOMETRY, fund, click, fit, dismiss_odds
from validate_payments_browser import arm, geometry

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")

BADGE = """() => {
  const token = document.querySelector('[data-bet="horn"] .wager-token');
  const badge = token.querySelector('.token-minimum');
  const value = token.querySelector('.token-value');
  const r = e => e.getBoundingClientRect();
  const t = r(token), b = r(badge), v = r(value), h = r(token.closest('.bet-zone'));
  const overlap = Math.max(0, Math.min(b.bottom,h.bottom)-Math.max(b.top,h.top)) *
    Math.max(0, Math.min(b.right,h.right)-Math.max(b.left,h.left));
  return {
    text: badge.textContent, wrap: getComputedStyle(badge).whiteSpace,
    gap: b.top-v.bottom, font: getComputedStyle(value).fontSize,
    tokenFont: getComputedStyle(token).fontSize,
    inside: overlap/(b.width*b.height),
    width: b.width, height: b.height
  };
}"""

ANCHOR = """key => {
  const anchor = document.querySelector('[data-puck-anchor="'+key+'"]').getBoundingClientRect();
  const puck = document.querySelector('.puck').getBoundingClientRect();
  return Math.max(...['x','y','width','height'].map(k=>Math.abs(anchor[k]-puck[k])));
}"""

def record_motion(page, target):
    page.evaluate("""key => {
      const destination = document.querySelector('[data-puck-anchor="'+key+'"]').parentElement;
      const section = destination.getBoundingClientRect();
      const puck = document.querySelector('.puck');
      const bounds = puck.getBoundingClientRect();
      const start = bounds.x + bounds.width / 2;
      const radius = bounds.width / 2;
      const right = section.left > start;
      window.puckTrace = [];
      let started = false;
      function tick() {
        const phase = puck.dataset.phase;
        const box = puck.getBoundingClientRect();
        const center = box.x + box.width/2;
        if (phase !== 'rest') started = true;
        if (started) window.puckTrace.push({
          phase, face:puck.textContent, x:center, y:box.y,
          crossing: right ? center+radius-section.left : section.right-(center-radius)
        });
        if (!started || phase !== 'rest') requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }""", target)

def assert_motion(page, target, face):
    page.wait_for_function("window.puckTrace?.some(f=>f.phase==='rest')")
    trace = page.evaluate("window.puckTrace")
    assert {"lift","move","flip","settle","rest"} <= {f["phase"] for f in trace}, trace
    first_flip = next(f for f in trace if f["phase"] == "flip")
    assert first_flip["crossing"] >= -1, first_flip
    last_move = [f for f in trace if f["phase"] == "move" and f["crossing"] < 0]
    assert last_move, trace
    assert trace[-1]["face"] == face
    assert page.evaluate(ANCHOR, target) < .6
    return first_flip["crossing"]

if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        page = browser.new_page(viewport={"width":1440,"height":900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(URL)
        fund(page)
        click(page, "horn")
        for width, height in VIEWPORTS:
            fit(page, width, height)
            badge = page.evaluate(BADGE)
            assert badge["text"] == "MIN 4" and badge["wrap"] == "nowrap", badge
            assert badge["gap"] >= -.1 and badge["font"] == badge["tokenFont"], (width,height,badge)
            assert badge["inside"] > .5, (width,height,badge)
            assert page.locator(".roll").is_disabled()
            assert page.evaluate(ANCHOR, "off") < .6
            # Only the header meter moves; its number window shares the button baseline.
            assert page.evaluate("""() => {
              const meter=document.querySelector('.game-tokens');
              const button=document.querySelector('.pocket-all');
              const rect=e=>e.getBoundingClientRect();
              const controls=rect(document.querySelector('.control-deck'));
              const before=rect(meter);
              const bottom=rect(meter.querySelector('strong')).bottom;
              meter.style.transform='translateY(-2px)';
              const old=rect(meter);
              const same=rect(document.querySelector('.control-deck'));
              meter.style.removeProperty('transform');
              const scale=rect(meter).width/meter.offsetWidth;
              return Math.abs(old.y-before.y-3*scale)<.1 &&
                Math.abs(bottom-rect(button).bottom)<2*scale &&
                controls.y===same.y && controls.height===same.height;
            }""")
            assert not page.evaluate(GEOMETRY), (width,height,page.evaluate(GEOMETRY))
            print(f"PASS minimum badge, resting puck and fixed geometry {width}x{height}", flush=True)
        fit(page,1440,900)
        page.get_by_role("button",name="Clear Last Bet").click()
        click(page,"field")
        click(page,"field")
        click(page,"field")
        arm(page,2,3)
        before = geometry(page)
        record_motion(page,"5")
        page.locator(".roll").click()
        assert_motion(page,"5","ON")
        reset = page.get_by_role("button",name="RESET POINT",exact=True)
        reset.wait_for()
        assert page.evaluate("""() => {
          const b=document.querySelector('.reset-point').getBoundingClientRect();
          const a=document.querySelector('[data-puck-anchor="off"]').getBoundingClientRect();
          const s=document.querySelector('.dont-come-column').getBoundingClientRect();
          const scale=s.width/document.querySelector('.dont-come-column').offsetWidth;
          return Math.abs(b.x+b.width/2-a.x-a.width/2)<.6 &&
            Math.abs(b.y+b.height/2-s.top-scale)<.6;
        }""")
        assert geometry(page) == before
        click(page,"buy-8")
        assert reset.count() == 0
        page.get_by_role("button",name="Clear Last Bet").click()
        reset.wait_for()
        assert page.locator('.number-cell.marked').inner_text() == "5"
        history = page.locator(".roll-history").inner_text() if page.locator(".roll-history").count() else ""
        balance = page.locator(".game-tokens strong").inner_text()
        record_motion(page,"off")
        reset.click()
        assert_motion(page,"off","OFF")
        assert reset.count() == 0 and page.locator(".number-cell.marked").count() == 0
        assert page.locator(".game-tokens strong").inner_text() == balance
        if history: assert page.locator(".roll-history").inner_text() == history
        assert geometry(page) == before
        # Exercise a normal seven-out as well as the explicit reset.
        for _ in range(3): click(page,"field")
        arm(page,3,3)
        record_motion(page,"6")
        page.locator(".roll").click()
        assert_motion(page,"6","ON")
        for _ in range(3): click(page,"field")
        arm(page,3,4)
        record_motion(page,"off")
        page.locator(".roll").click()
        assert_motion(page,"off","OFF")
        assert reset.count() == 0

        # Reduced-motion preference must snap directly to the destination.
        page.emulate_media(reduced_motion="reduce")
        for _ in range(3): click(page,"field")
        arm(page,2,3)
        page.locator(".roll").click()
        page.wait_for_function("document.querySelector('.puck').textContent==='ON'")
        assert page.locator(".puck").get_attribute("data-phase") == "rest"
        assert page.evaluate(ANCHOR,"5") < .6
        reset.click()
        assert page.locator(".puck").get_attribute("data-phase") == "rest"
        assert page.evaluate(ANCHOR,"off") < .6

        assert not errors, errors
        print("PASS explicit reset, reversible boundary-triggered puck, preserved balances and geometry",flush=True)
        browser.close()
