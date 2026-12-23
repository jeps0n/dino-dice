"""Mobile launch, native fullscreen/fallback, retained session and desktop parity.

Run against the production preview. An optional DINO_DICE_BASELINE_URL enables
exact cabinet geometry and screenshot comparison with another verified build.
"""
import os
import base64
from playwright.sync_api import sync_playwright
from validate_browser import URL, GEOMETRY, click, fit, fund

BASELINE_URL = os.getenv("DINO_DICE_BASELINE_URL")
ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
SEED = "Math.random = () => 0.7;"
FALLBACK = """Object.defineProperty(document, 'fullscreenEnabled', {get: () => false});"""
DENIED = """Object.defineProperty(document, 'fullscreenEnabled', {get: () => true});
Element.prototype.requestFullscreen = function () {
  window.fullscreenRequests = (window.fullscreenRequests || 0) + 1;
  return Promise.reject(new Error('Fullscreen denied'));
};
Object.defineProperty(screen.orientation, 'lock', {value: async mode => {
  window.requestedOrientation = mode;
  throw new Error('Orientation denied');
}});
Object.defineProperty(screen.orientation, 'unlock', {value: () => {
  window.orientationUnlocked = true;
}});"""
GEOMETRY_SNAPSHOT = """() => [...document.querySelectorAll(
  '.app-shell,.machine,.upper-deck,.surface,.table-main,.control-deck,.outer-header,.bet-zone,.chip,.puck,.roll'
)].map(e => {
  const r=e.getBoundingClientRect(), c=getComputedStyle(e);
  return [e.className,e.dataset.bet||'',r.x,r.y,r.width,r.height,c.fontSize,c.backgroundColor];
})"""
SESSION_SNAPSHOT = """() => ({
  balance: document.querySelector('.game-tokens strong').textContent,
  total: document.querySelector('.total-wager strong').textContent,
  tokens: [...document.querySelectorAll('.bet-zone.occupied')].map(e=>[e.dataset.bet,e.querySelector('.token-value').textContent]),
  history: document.querySelector('.history-strip')?.textContent,
  point: document.querySelector('.puck').textContent,
})"""


def mobile_page(browser, size, ua=ANDROID, setup=""):
    page = browser.new_page(viewport={"width": size[0], "height": size[1]},
                            is_mobile=True, has_touch=True, device_scale_factor=1,
                            user_agent=ua, reduced_motion="reduce")
    page.add_init_script(SEED)
    if setup:
        page.add_init_script(setup)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.get_by_role("button", name="PLAY DINO DICE", exact=True).wait_for()
    assert not page.locator(".app-shell").is_visible()
    assert page.locator(".mobile-launch .dino-egg").inner_html() == page.locator(".brand .dino-egg").inner_html()
    assert page.evaluate("""() => [...document.querySelector('.mobile-launch').children].every(e => {
      const r=e.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    })""")
    return page, errors


def check_fit(page, width, height):
    fit(page, width, height)
    assert page.locator(".app-shell").is_visible()
    assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
    assert page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1")
    exit_box = page.locator(".outer-header-actions > .mobile-exit").bounding_box()
    machine = page.locator(".machine").bounding_box()
    assert exit_box and machine
    assert exit_box["y"] + exit_box["height"] <= machine["y"] + 1
    pocket_box = page.locator(".pocket-access").bounding_box()
    assert 6 <= exit_box["x"] - pocket_box["x"] - pocket_box["width"] <= 10
    assert abs(exit_box["y"] + exit_box["height"] / 2 - pocket_box["y"] - pocket_box["height"] / 2) < 1
    assert exit_box["x"] + exit_box["width"] <= machine["x"] + machine["width"] - 3
    assert page.evaluate("""() => {
      const exit = document.querySelector('.outer-header-actions > .mobile-exit').getBoundingClientRect();
      return ['.virtual-note', '.pocket-access'].every(selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return exit.right <= r.left || exit.left >= r.right || exit.bottom <= r.top || exit.top >= r.bottom;
      });
    }""")


def exit_game(page):
    modal = page.locator("dialog[open] .mobile-exit")
    if modal.count():
        modal.click()
    else:
        page.locator(".outer-header-actions > .mobile-exit").click()
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    assert not page.locator(".app-shell").is_visible()
    assert not page.locator("dialog[open]").count()


def resume(page):
    page.get_by_role("button", name="RESUME DINO DICE").click()
    page.locator(".app-shell").wait_for(state="visible")


def desktop_parity(browser):
    for width, height in [(1920, 1080), (1440, 900), (960, 1080), (800, 900), (390, 844)]:
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.add_init_script(SEED)
        page.goto(URL)
        assert not page.locator(".mobile-experience").count()
        fund(page)
        for bet in ("pass", "field", "big-6", "buy-8"):
            click(page, bet)
        fit(page, width, height)
        assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
        if BASELINE_URL:
            baseline = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            baseline.add_init_script(SEED)
            baseline.goto(BASELINE_URL)
            fund(baseline)
            for bet in ("pass", "field", "big-6", "buy-8"):
                click(baseline, bet)
            fit(baseline, width, height)
            assert baseline.evaluate(GEOMETRY_SNAPSHOT) == page.evaluate(GEOMETRY_SNAPSHOT)
            # Pointer-independent screenshots of the complete populated cabinet.
            for candidate in (baseline, page):
                candidate.mouse.move(0, 0)
                candidate.evaluate("document.activeElement.blur()")
            images = [base64.b64encode(candidate.screenshot(animations="disabled")).decode("ascii")
                      for candidate in (baseline, page)]
            # Browser rasterization can differ by a few antialiased edge pixels.
            # Geometry is compared exactly above; allow only tiny raster variance.
            changed = page.evaluate("""async images => {
              const bitmaps = await Promise.all(images.map(async data => {
                const img = new Image();
                img.src = 'data:image/png;base64,' + data;
                await img.decode();
                const canvas = document.createElement('canvas');
                canvas.width = img.width; canvas.height = img.height;
                const context = canvas.getContext('2d');
                context.drawImage(img, 0, 0);
                return context.getImageData(0, 0, canvas.width, canvas.height).data;
              }));
              let changed = 0;
              for (let i = 0; i < bitmaps[0].length; i += 4) {
                if ([0, 1, 2].some(c => Math.abs(bitmaps[0][i+c] - bitmaps[1][i+c]) > 2)) changed++;
              }
              return changed / (bitmaps[0].length / 4);
            }""", images)
            assert changed <= .0001, f"Desktop pixel difference: {changed:.6%}"
            baseline.close()
        page.close()
        print(f"PASS desktop unchanged {width}x{height}", flush=True)


def fallback_flow(browser):
    page, errors = mobile_page(browser, (390, 844), IPHONE, FALLBACK)
    page.get_by_role("button", name="PLAY DINO DICE").click()
    page.locator(".app-shell").wait_for(state="visible")
    assert not page.get_by_role("heading", name="Rotate to play").count()
    assert page.evaluate("""() => {
      const r = document.querySelector('.app-shell').getBoundingClientRect();
      return r.height > r.width && r.left >= -1 && r.top >= -1
        && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    }""")
    # Stage and resume while the physical viewport is still portrait.
    # Stage a decision, exit directly from the native modal, then resume it.
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    exit_game(page)
    resume(page)
    pocket = page.locator(".pocket-dialog[open]")
    pocket.wait_for()
    assert pocket.locator(".staging-row strong").inner_text() == "100"
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    for bet in ("pass", "field", "big-6"):
        click(page, bet)
    assert page.locator(".roll").is_enabled()
    page.locator(".roll").click()
    page.wait_for_function("document.querySelectorAll('.history-card:not(.empty)').length > 0")
    # Random seed produces 5 + 5, creating a point and a pending odds offer.
    page.locator(".odds-dialog[open]").wait_for()
    before = page.evaluate(SESSION_SNAPSHOT)
    exit_game(page)
    page.wait_for_timeout(6500)
    resume(page)
    page.locator(".odds-dialog[open]").wait_for()
    page.locator(".odds-dialog .no-odds").click()
    assert page.evaluate(SESSION_SNAPSHOT) == before
    assert not page.get_by_role("heading", name="Rotate to play").count()
    assert page.locator(".app-shell").is_visible()
    page.set_viewport_size({"width": 844, "height": 390})
    page.locator(".app-shell").wait_for(state="visible")
    assert page.evaluate(SESSION_SNAPSHOT) == before
    check_fit(page, 844, 390)
    exit_game(page)
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    page.reload()
    page.get_by_role("button", name="PLAY DINO DICE", exact=True).wait_for()
    assert page.locator(".game-tokens strong").text_content() == "0.00"
    assert not errors, errors
    page.close()
    print("PASS portrait launch, fallback, native-dialog exit, staged transfer, odds pause, rotation, resume and fresh refresh", flush=True)


def denied_flow(browser):
    page, errors = mobile_page(browser, (852, 393), ANDROID, DENIED)
    page.get_by_role("button", name="PLAY DINO DICE").click()
    page.locator(".app-shell").wait_for(state="visible")
    assert page.evaluate("window.fullscreenRequests") == 1
    assert page.evaluate("window.requestedOrientation") == "landscape"
    check_fit(page, 852, 393)
    exit_game(page)
    assert page.evaluate("window.orientationUnlocked")
    resume(page)
    assert page.evaluate("window.fullscreenRequests") == 2
    assert not errors, errors
    page.close()
    print("PASS landscape launch and denied fullscreen fallback", flush=True)


def portrait_payments(browser):
    page, errors = mobile_page(browser, (390, 844), IPHONE, FALLBACK)
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="PLAY DINO DICE").click()
    fund(page)
    for bet in ("pass", "field", "big-6"):
        click(page, bet)
    page.locator(".roll").click()
    page.locator(".payment-layer").wait_for()
    page.wait_for_timeout(850)
    # A 10 pays the FIELD; payout discs must arrive at the physical rotated region.
    assert page.evaluate("""() => {
      const zone = document.querySelector('[data-bet="field"]').getBoundingClientRect();
      return [...document.querySelectorAll('.payment-chip')].every(chip => {
        const r = chip.getBoundingClientRect();
        const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
        return x >= zone.left && x <= zone.right && y >= zone.top && y <= zone.bottom;
      });
    }""")
    page.locator(".odds-dialog[open]").wait_for()
    assert page.locator(".last-win strong").inner_text() == "2.00"
    assert page.locator(".game-tokens strong").inner_text() == "99.00"
    page.locator(".odds-dialog .no-odds").click()
    assert page.evaluate("""() => {
      const p = document.querySelector('.puck').getBoundingClientRect();
      const a = document.querySelector('[data-puck-anchor="10"]').getBoundingClientRect();
      return Math.abs((p.left+p.right-a.left-a.right)/2)<1 &&
        Math.abs((p.top+p.bottom-a.top-a.bottom)/2)<1;
    }""")
    assert not errors, errors
    page.close()
    print("PASS rotated payout arrival, finalized balance and point puck", flush=True)


def native_flow(browser):
    page, errors = mobile_page(browser, (844, 390))
    page.get_by_role("button", name="PLAY DINO DICE").click()
    page.locator(".app-shell").wait_for(state="visible")
    page.wait_for_timeout(500)
    if not page.evaluate("document.fullscreenElement === document.documentElement"):
        page.close()
        print("LIMITATION native fullscreen unavailable in this browser context", flush=True)
        return
    fund(page)
    click(page, "pass")
    before = page.evaluate(SESSION_SNAPSHOT)
    # Simulate the user agent's native fullscreen escape, not our X handler.
    page.evaluate("document.exitFullscreen()")
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    resume(page)
    assert page.evaluate(SESSION_SNAPSHOT) == before
    page.wait_for_function("document.fullscreenElement === document.documentElement")
    exit_game(page)
    page.wait_for_function("!document.fullscreenElement")
    assert not errors, errors
    page.close()
    print("PASS actual native fullscreen entry, browser exit, resume and X exit", flush=True)


def mobile_geometry(browser):
    for width, height in [(667, 375), (844, 390), (932, 430), (1024, 768)]:
        page, errors = mobile_page(browser, (width, height), ANDROID, FALLBACK)
        page.get_by_role("button", name="PLAY DINO DICE").click()
        page.locator(".app-shell").wait_for(state="visible")
        fund(page)
        for bet in ("pass", "field", "big-6", "buy-8"):
            click(page, bet)
        check_fit(page, width, height)
        if BASELINE_URL:
            baseline = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            baseline.add_init_script(SEED)
            baseline.goto(BASELINE_URL)
            fund(baseline)
            for bet in ("pass", "field", "big-6", "buy-8"):
                click(baseline, bet)
            fit(baseline, width, height)
            assert baseline.evaluate(GEOMETRY_SNAPSHOT) == page.evaluate(GEOMETRY_SNAPSHOT)
            baseline.close()
        assert not errors, errors
        page.close()
        print(f"PASS mobile landscape cabinet geometry {width}x{height}", flush=True)


def safe_area_flow(browser):
    page, errors = mobile_page(browser, (844, 390), IPHONE, FALLBACK)
    page.locator(".mobile-experience").evaluate("""e => {
      e.style.setProperty('--mobile-safe-top', '8px');
      e.style.setProperty('--mobile-safe-left', '47px');
      e.style.setProperty('--mobile-safe-right', '16px');
      e.style.setProperty('--mobile-safe-bottom', '21px');
    }""")
    page.get_by_role("button", name="PLAY DINO DICE").tap()
    page.locator(".app-shell").wait_for(state="visible")
    page.get_by_role("button", name="My Pocket", exact=True).tap()
    page.get_by_role("button", name="Stage 100 tokens").tap()
    page.get_by_role("button", name="Add Tokens").tap()
    page.get_by_role("button", name="Close pocket").tap()
    page.locator('[data-bet="pass"]').tap()
    assert page.locator('[data-bet="pass"] .token-value').inner_text() == "1"
    assert page.evaluate("""() => {
      const safe = document.querySelector('.mobile-safe-area').getBoundingClientRect();
      const contained = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return r.left >= safe.left && r.top >= safe.top && r.right <= safe.right && r.bottom <= safe.bottom;
      };
      window.scrollTo(100, 100);
      return contained('.app-shell') && contained('.outer-header-actions > .mobile-exit')
        && scrollX === 0 && scrollY === 0;
    }""")
    page.get_by_role("button", name="My Pocket", exact=True).tap()
    assert page.evaluate("""() => {
      const safe = document.querySelector('.mobile-safe-area').getBoundingClientRect();
      const modal = document.querySelector('.pocket-dialog').getBoundingClientRect();
      return Math.abs((safe.left + safe.right) / 2 - (modal.left + modal.right) / 2) < 1
        && Math.abs((safe.top + safe.bottom) / 2 - (modal.top + modal.bottom) / 2) < 1;
    }""")
    page.locator("dialog[open] .mobile-exit").tap()
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    assert not errors, errors
    page.close()
    print("PASS simulated asymmetric safe areas, touch placement, modal centering and touch exit", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        desktop_parity(browser)
        fallback_flow(browser)
        denied_flow(browser)
        portrait_payments(browser)
        native_flow(browser)
        mobile_geometry(browser)
        safe_area_flow(browser)
        browser.close()
