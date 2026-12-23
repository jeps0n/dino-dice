"""Mobile launch, native fullscreen/fallback, retained session and desktop parity.

Run against the production preview. An optional DINO_DICE_BASELINE_URL enables
exact cabinet geometry and screenshot comparison with another verified build.
The orientation pixel check requires Pillow (pip install pillow).
"""
import os
import base64
from playwright.sync_api import sync_playwright
from validate_browser import URL, GEOMETRY, click, fit, fund

BASELINE_URL = os.getenv("DINO_DICE_BASELINE_URL")
ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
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
    page.set_viewport_size({"width": width, "height": height})
    page.wait_for_function("""() => {
      const safe = document.querySelector('.mobile-safe-area');
      const env = document.querySelector('.environment');
      const scale = Number(getComputedStyle(env).getPropertyValue('--fit-scale'));
      const r = document.querySelector('.app-shell').getBoundingClientRect();
      return Math.abs(r.width - 1580 * scale) < .5 &&
             Math.abs(r.height - 730 * scale) < .5 &&
             r.width <= safe.clientWidth && r.height <= safe.clientHeight;
    }""")
    page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
    assert page.locator(".app-shell").is_visible()
    assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
    assert page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1")
    exit_box = page.locator(".outer-header-actions > .mobile-exit").bounding_box()
    machine = page.locator(".machine").bounding_box()
    assert exit_box and machine
    pocket_box = page.locator(".pocket-access").bounding_box()
    gap = exit_box["x"] - pocket_box["x"] - pocket_box["width"]
    assert gap > 0, "Exit must always be to the right of My Pocket"
    scale = float(page.locator(".environment").evaluate("e => getComputedStyle(e).getPropertyValue('--fit-scale')"))
    assert abs(gap - 12 * scale) < .2
    assert abs(exit_box["width"] - 64 * scale) < .2
    assert abs(exit_box["height"] - 64 * scale) < .2
    assert width - exit_box["x"] - exit_box["width"] >= 8 * scale - .2
    assert abs(exit_box["y"] + exit_box["height"]/2 - pocket_box["y"] - pocket_box["height"]/2 + 8 * scale) < .2
    assert exit_box["x"] >= 0 and exit_box["x"] + exit_box["width"] <= width
    assert abs(pocket_box["x"] + pocket_box["width"] - machine["x"] - machine["width"]) < 1
    assert page.evaluate("""() => {
      const exit = document.querySelector('.outer-header-actions > .mobile-exit').getBoundingClientRect();
      return ['.virtual-note', '.pocket-access'].every(selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return exit.right <= r.left || exit.left >= r.right || exit.bottom <= r.top || exit.top >= r.bottom;
      });
    }""")


def exit_game(page):
    assert not page.locator(".pocket-dialog[open]").count()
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
    # The cabinet bottom faces the physical right edge.
    assert page.evaluate("""() => {
      const control = document.querySelector('.control-deck').getBoundingClientRect();
      const upper = document.querySelector('.upper-deck').getBoundingClientRect();
      return control.left > upper.right;
    }""")
    # My Pocket is independently upright and blocks the application's exit.
    page.get_by_role("button", name="My Pocket", exact=True).click()
    pocket = page.locator(".pocket-dialog[open]")
    pocket.wait_for()
    assert page.get_by_role("button", name="Exit game view").count() == 0
    assert pocket.evaluate("""e => {
      const r = e.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(e).transform);
      return Math.abs(m.b) < 0.01 && Math.abs(m.c) < 0.01 && m.a > 0 && m.d > 0 &&
        r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
        getComputedStyle(e, '::backdrop').backgroundColor === 'rgba(10, 16, 20, 0.97)';
    }""")
    page.get_by_role("button", name="Stage 100 tokens").click()
    assert pocket.locator(".staging-row strong").inner_text() == "100"
    page.set_viewport_size({"width": 844, "height": 390})
    assert pocket.locator(".staging-row strong").inner_text() == "100"
    page.set_viewport_size({"width": 390, "height": 844})
    assert pocket.locator(".staging-row strong").inner_text() == "100"
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    assert page.get_by_role("button", name="Exit game view").is_visible()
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
    print("PASS right-edge portrait fallback, independent pocket, exit hierarchy, staging, odds pause, rotation and resume", flush=True)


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


def portrait_history(browser):
    page, errors = mobile_page(browser, (402, 874), IPHONE, FALLBACK)
    page.get_by_role("button", name="PLAY DINO DICE").click()
    fund(page)
    for _ in range(3):
        click(page, "big-6")
    for index in range(12):
        page.locator(".roll").click()
        page.wait_for_function(
            "count => document.querySelectorAll('.history-card:not(.empty)').length === count",
            arg=index + 1,
        )
    slider = page.get_by_role("slider", name="History position")
    thumb = page.locator(".history-thumb").bounding_box()
    rail = slider.bounding_box()
    assert thumb and rail
    x = thumb["x"] + thumb["width"] / 2
    page.mouse.move(x, thumb["y"] + thumb["height"] / 2)
    page.mouse.down()
    page.mouse.move(x, rail["y"] - 10, steps=8)
    page.mouse.up()
    assert slider.get_attribute("aria-valuenow") == "5"
    assert page.get_by_text("End of history", exact=True).is_visible()
    thumb = page.locator(".history-thumb").bounding_box()
    page.mouse.move(x, thumb["y"] + thumb["height"] / 2)
    page.mouse.down()
    page.mouse.move(x, rail["y"] + rail["height"] + 10, steps=8)
    page.mouse.up()
    assert slider.get_attribute("aria-valuenow") == "0"
    assert not errors, errors
    page.close()
    print("PASS counterclockwise portrait history drag in both directions", flush=True)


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
    # The browser can still leave native fullscreen independently of our X.
    page.get_by_role("button", name="My Pocket", exact=True).click()
    assert not page.get_by_role("button", name="Exit game view").count()
    page.evaluate("document.exitFullscreen()")
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    resume(page)
    assert page.evaluate(SESSION_SNAPSHOT) == before
    page.wait_for_function("document.fullscreenElement === document.documentElement")
    page.locator(".pocket-dialog[open]").wait_for()
    assert not page.get_by_role("button", name="Exit game view").count()
    page.get_by_role("button", name="Close pocket").click()
    exit_game(page)
    page.wait_for_function("!document.fullscreenElement")
    assert not errors, errors
    page.close()
    print("PASS actual native fullscreen entry, browser exit, resume and X exit", flush=True)


def mobile_geometry(browser):
    for width, height in [(667, 375), (844, 390), (932, 430), (1024, 768), (1400, 360)]:
        page, errors = mobile_page(browser, (width, height), ANDROID, FALLBACK)
        page.get_by_role("button", name="PLAY DINO DICE").click()
        page.locator(".app-shell").wait_for(state="visible")
        fund(page)
        for bet in ("pass", "field", "big-6", "buy-8"):
            click(page, bet)
        check_fit(page, width, height)
        assert page.locator(".app-shell").evaluate("e => e.offsetWidth === 1580 && e.offsetHeight === 730")
        assert not errors, errors
        page.close()
        print(f"PASS mobile landscape cabinet geometry {width}x{height}", flush=True)


def orientation_flow(browser):
    page, errors = mobile_page(browser, (402, 874), IPHONE, FALLBACK)
    page.get_by_role("button", name="PLAY DINO DICE").click()
    fund(page)
    click(page, "pass")
    before = page.evaluate(SESSION_SNAPSHOT)
    cdp = page.context.new_cdp_session(page)
    # Compare rendered bounds in the same landscape coordinate space, relative
    # to the cabinet. This includes the button outside the cabinet perimeter.
    snapshot = """() => {
      const portrait = innerHeight > innerWidth;
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return portrait ? [innerHeight-r.bottom, r.left, r.height, r.width]
                        : [r.left, r.top, r.width, r.height];
      };
      const shell = rect('.app-shell');
      return ['.app-shell', '.machine', '.upper-deck', '.surface', '.control-deck',
        '.pocket-access', '.outer-header-actions > .mobile-exit'].map(selector => {
        const r = rect(selector);
        return [r[0]-shell[0],r[1]-shell[1],r[2],r[3]];
      });
    }"""
    reference = page.evaluate(snapshot)
    for orientation, angle, width, height in (
        ("landscapePrimary", 90, 874, 402),
        ("landscapeSecondary", 270, 874, 402),
        ("portraitSecondary", 180, 402, 874),
        ("portraitPrimary", 0, 402, 874),
    ):
        cdp.send("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 1, "mobile": True,
            "screenWidth": width, "screenHeight": height,
            "screenOrientation": {"type": orientation, "angle": angle},
        })
        page.wait_for_function("size => innerWidth === size[0] && innerHeight === size[1]", arg=[width, height])
        page.wait_for_function("""portrait => {
          const r = document.querySelector('.app-shell').getBoundingClientRect();
          return (r.height > r.width) === portrait;
        }""", arg=height > width)
        page.wait_for_function("""portrait => {
          const env = document.querySelector('.environment');
          const safe = document.querySelector('.mobile-safe-area');
          return Math.abs(env.clientWidth - (portrait ? safe.clientHeight : safe.clientWidth)) <= 1;
        }""", arg=height > width)
        page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
        actual = page.evaluate(snapshot)
        for expected, measured in zip(reference, actual):
            assert all(abs(a-b) < 1 for a,b in zip(expected, measured)), (orientation, expected, measured)
        pocket, exit = actual[-2:]
        scale = exit[2] / 64
        assert abs(exit[0] - pocket[0] - pocket[2] - 12 * scale) < .2
        assert abs(exit[3] - 64 * scale) < .2
        assert abs(exit[1]+exit[3]/2-pocket[1]-pocket[3]/2+8*scale) < .2
        assert page.evaluate(SESSION_SNAPSHOT) == before
        assert page.evaluate("""() => {
          const r = document.querySelector('.app-shell').getBoundingClientRect();
          window.scrollTo(10, 10);
          return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 &&
            r.bottom <= innerHeight + 1 && scrollX === 0 && scrollY === 0;
        }""")
        page.get_by_role("button", name="My Pocket", exact=True).click()
        assert page.locator(".pocket-dialog").evaluate("""e => {
          const m = new DOMMatrix(getComputedStyle(e).transform), r = e.getBoundingClientRect();
          return Math.abs(m.b) < .01 && Math.abs(m.c) < .01 && m.a > 0 && m.d > 0 &&
            r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        }""")
        page.get_by_role("button", name="Close pocket").click()
        assert page.evaluate(SESSION_SNAPSHOT) == before
    assert not errors, errors
    page.close()
    print("PASS both landscape edges, both portrait API states, upright pocket and no scroll", flush=True)


def orientation_pixels(browser):
    # Pillow is required only for this full-resolution screenshot comparison.
    from io import BytesIO
    from PIL import Image, ImageChops, ImageStat

    for width, height, dpr in ((844, 390, 1), (874, 402, 1), (874, 402, 3)):
        page, errors = mobile_page(browser, (width, height), IPHONE, FALLBACK)
        page.get_by_role("button", name="PLAY DINO DICE").click()
        fund(page)
        for bet in ("pass", "field", "big-6", "buy-8"):
            click(page, bet)
        state = page.evaluate(SESSION_SNAPSHOT)
        cdp = page.context.new_cdp_session(page)
        captures = {}
        geometry = {}
        for name, angle, w, h in (
            ("landscapePrimary", 90, width, height),
            ("landscapeSecondary", 270, width, height),
            ("portraitPrimary", 0, height, width),
        ):
            cdp.send("Emulation.setDeviceMetricsOverride", {
                "width": w, "height": h, "deviceScaleFactor": dpr, "mobile": True,
                "screenWidth": w, "screenHeight": h,
                "screenOrientation": {"type": name, "angle": angle},
            })
            page.wait_for_function("s => innerWidth === s[0] && innerHeight === s[1]", arg=[w, h])
            page.mouse.move(0, 0)
            page.evaluate("document.activeElement.blur()")
            page.wait_for_timeout(300)
            page.evaluate("document.getAnimations().forEach(a => { a.pause(); a.currentTime = 0; })")
            assert page.evaluate(SESSION_SNAPSHOT) == state
            geometry[name] = page.evaluate("""() => {
              const portrait = innerHeight > innerWidth;
              return [...document.querySelectorAll('.app-shell, .app-shell *')].filter(e => {
                const r = e.getBoundingClientRect();
                return r.width > 0 && r.height > 0;
              }).map(e => {
                const r = e.getBoundingClientRect();
                return portrait ? [innerHeight-r.bottom, r.left, r.height, r.width]
                                : [r.left, r.top, r.width, r.height];
              });
            }""")
            png = cdp.send("Page.captureScreenshot", {"format": "png"})["data"]
            image = Image.open(BytesIO(base64.b64decode(png))).convert("RGB")
            # Normalize orientation using only a lossless quarter-turn.
            if h > w:
                image = image.transpose(Image.Transpose.ROTATE_270)
            assert image.size == (width * dpr, height * dpr)
            captures[name] = image

        pairs = (("landscapePrimary", "landscapeSecondary"),
                 ("landscapePrimary", "portraitPrimary"),
                 ("landscapeSecondary", "portraitPrimary"))
        for first, second in pairs:
            assert len(geometry[first]) == len(geometry[second])
            maximum_delta = max(abs(a-b) for r, s in zip(geometry[first], geometry[second])
                                for a, b in zip(r, s))
            assert maximum_delta < .05, (first, second, maximum_delta)
            difference = ImageChops.difference(captures[first], captures[second])
            r, g, b = difference.split()
            histogram = ImageChops.lighter(ImageChops.lighter(r, g), b).histogram()
            total = sum(histogram)
            changed = total - histogram[0]
            above_eight = sum(histogram[9:])
            mean = sum(ImageStat.Stat(difference).mean) / 3
            print(f"PIXELS {width}x{height} DPR {dpr} {first}/{second}: "
                  f"{changed}/{total} different ({changed/total:.4%}), "
                  f"{above_eight} above 8 RGB levels, mean absolute channel delta {mean:.4f}, "
                  f"max geometry delta {maximum_delta:.5f} CSS px",
                  flush=True)
            if first.startswith("landscape") and second.startswith("landscape"):
                assert changed == 0
            # Rotation can change browser font/edge rasterization; report every
            # nonidentical pixel rather than claiming exact visual equality.
        assert not errors, errors
        page.close()


def unequal_phone_pixels(browser):
    """Replay the physical phone's unequal drawable rectangles at native DPR."""
    from io import BytesIO
    from PIL import Image, ImageChops, ImageStat

    width, height = 956, 440
    # Visible bounds measured from the phone screenshots, in CSS px.
    cases = [
        ("landscapePrimary", 90, width, height, 832, 360, 62, 60),
        ("landscapeSecondary", 270, width, height, 832, 360, 62, 60),
        ("portraitPrimary", 0, height, width, 440, 752, 0, 62),
    ]
    reference = None
    for first in (0, 2):
        page, errors = mobile_page(browser, (cases[first][2], cases[first][3]), IPHONE, FALLBACK + """
          Object.defineProperty(screen, 'width', {get: () => 956});
          Object.defineProperty(screen, 'height', {get: () => 440});
        """)
        cdp = page.context.new_cdp_session(page)
        captures = []
        geometry = []
        crop = None
        for index in ([0,1,2] if first == 0 else [2,0,1]):
            name, angle, w, h, vw, vh, x, y = cases[index]
            cdp.send("Emulation.setDeviceMetricsOverride", {
                "width": w, "height": h, "deviceScaleFactor": 3, "mobile": True,
                "screenWidth": w, "screenHeight": h,
                "screenOrientation": {"type": name, "angle": angle},
            })
            page.evaluate("""([w,h,x,y]) => {
              const viewport = visualViewport;
              for (const [key,value] of Object.entries({width:w,height:h,offsetLeft:x,offsetTop:y}))
                Object.defineProperty(viewport,key,{configurable:true,get:()=>value});
              viewport.dispatchEvent(new Event('resize'));
            }""", [vw,vh,x,y])
            page.wait_for_timeout(350)
            if index == first:
                page.get_by_role("button", name="PLAY DINO DICE").click()
                fund(page)
                for bet in ("pass","field","big-6","buy-8"):
                    click(page,bet)
                state = page.evaluate(SESSION_SNAPSHOT)
            page.mouse.move(0,0)
            page.evaluate("document.activeElement.blur()")
            page.evaluate("document.getAnimations().forEach(a=>{a.pause();a.currentTime=0})")
            page.wait_for_timeout(250)
            assert page.evaluate(SESSION_SNAPSHOT) == state
            metrics = page.evaluate("""() => {
              const portrait = innerHeight > innerWidth;
              const normalize = r => portrait
                ? [innerHeight-r.bottom,r.left,r.height,r.width]
                : [r.left,r.top,r.width,r.height];
              const shell = document.querySelector('.app-shell');
              const base = normalize(shell.getBoundingClientRect());
              const exit = document.querySelector('.outer-header-actions > .mobile-exit');
              const safe = document.querySelector('.mobile-safe-area').getBoundingClientRect();
              const nodes = [shell,...shell.querySelectorAll('*')].filter(e=>{
                const r=e.getBoundingClientRect();return r.width>0&&r.height>0;
              });
              const contained = [shell,exit].every(e=>{
                const r=e.getBoundingClientRect();
                return r.left>=safe.left-.1 && r.top>=safe.top-.1 &&
                  r.right<=safe.right+.1 && r.bottom<=safe.bottom+.1;
              });
              return {base,contained,scale:Number(getComputedStyle(shell).getPropertyValue('--fit-scale')),
                nodes:nodes.map(e=>normalize(e.getBoundingClientRect()))};
            }""")
            assert metrics["contained"]
            assert abs(metrics["scale"] - 752/1748) < .00001, metrics["scale"]
            geometry.append(metrics["nodes"])
            raw = Image.open(BytesIO(base64.b64decode(cdp.send("Page.captureScreenshot", {"format":"png"})["data"]))).convert("RGB")
            assert raw.size == (w*3,h*3)
            if h > w:
                raw = raw.transpose(Image.Transpose.ROTATE_270)
            # Reuse the exact same physical crop for every orientation.
            # No per-image translation, interpolation or resizing.
            bx,by,bw,bh = metrics["base"]
            x0 = round(bx*3)
            y0 = round((by-32*metrics["scale"])*3)
            cw = round((bw+84*metrics["scale"])*3)
            ch = round((bh+32*metrics["scale"])*3)
            # Keep the crop within the screenshot; top padding is the shared X clearance.
            assert x0>=0 and y0>=0 and x0+cw<=raw.width and y0+ch<=raw.height
            bounds = (x0,y0,x0+cw,y0+ch)
            if crop is None:
                crop = bounds
            assert bounds == crop, (name, bounds, crop)
            captures.append((name,raw.crop(crop)))
        for i in range(1,len(captures)):
            delta = max(abs(a-b) for r,s in zip(geometry[0],geometry[i]) for a,b in zip(r,s))
            assert len(geometry[0]) == len(geometry[i]) and delta < .05, delta
            diff = ImageChops.difference(captures[0][1],captures[i][1])
            r,g,b = diff.split()
            hist=ImageChops.lighter(ImageChops.lighter(r,g),b).histogram()
            total=sum(hist)
            print(f"UNEQUAL PHONE {captures[0][0]}/{captures[i][0]}: "
                  f"{total-hist[0]}/{total} differing physical pixels, "
                  f"mean delta {sum(ImageStat.Stat(diff).mean)/3:.4f}, geometry delta {delta:.5f} CSS px",flush=True)
        if reference is not None:
            assert geometry[0] == reference or max(abs(a-b) for r,s in zip(geometry[0],reference) for a,b in zip(r,s)) < .05
        reference = geometry[0]
        assert not errors,errors
        page.close()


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
    assert page.get_by_role("button", name="Exit game view").count() == 0
    page.get_by_role("button", name="Close pocket").tap()
    exit_game(page)
    assert not errors, errors
    page.close()
    print("PASS simulated asymmetric safe areas, touch placement, modal centering and touch exit", flush=True)


def visible_viewport_flow(browser):
    page, errors = mobile_page(browser, (874, 402), IPHONE, FALLBACK + """
      Object.defineProperty(screen, 'width', {get: () => 874});
      Object.defineProperty(screen, 'height', {get: () => 402});
    """)
    page.get_by_role("button", name="PLAY DINO DICE").tap()
    fund(page)
    # Emulate a browser bar and asymmetric visible origin without resizing the
    # layout viewport. The physical browser itself remains outside the DOM.
    page.evaluate("""() => {
      const viewport = window.visualViewport;
      const next = { width: 820, height: 325, offsetTop: 30, offsetLeft: 18 };
      for (const [key, value] of Object.entries(next))
        Object.defineProperty(viewport, key, { configurable: true, get: () => value });
      viewport.dispatchEvent(new Event('resize'));
    }""")
    page.wait_for_function("""() => {
      const r = document.querySelector('.mobile-experience').getBoundingClientRect();
      return Math.abs(r.left-18)<1 && Math.abs(r.top-30)<1 && Math.abs(r.width-820)<1 && Math.abs(r.height-325)<1;
    }""")
    page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
    page.wait_for_function("""() => {
      const safe = document.querySelector('.mobile-safe-area').getBoundingClientRect();
      const x = document.querySelector('.outer-header-actions > .mobile-exit').getBoundingClientRect();
      const shell = document.querySelector('.app-shell').getBoundingClientRect();
      const p = document.querySelector('.pocket-access').getBoundingClientRect();
      const scale = Number(getComputedStyle(document.querySelector('.environment')).getPropertyValue('--fit-scale'));
      return x.right <= safe.right - 8 * scale + .2 && x.left > p.right && x.top >= safe.top &&
             x.bottom <= safe.bottom && shell.left >= safe.left && shell.right <= safe.right &&
             shell.top >= safe.top && shell.bottom <= safe.bottom &&
             !!document.elementFromPoint(x.x+x.width/2,x.y+x.height/2)?.closest('.mobile-exit');
    }""")
    page.get_by_role("button", name="My Pocket", exact=True).tap()
    assert page.locator(".pocket-dialog").evaluate("""e => {
      const r=e.getBoundingClientRect(), s=document.querySelector('.mobile-safe-area').getBoundingClientRect();
      return Math.abs(r.left+r.right-s.left-s.right)<2 && Math.abs(r.top+r.bottom-s.top-s.bottom)<2;
    }""")
    page.get_by_role("button", name="Close pocket").tap()
    # Same drawable rectangle, transposed: no orientation gets a different fit.
    before = page.locator(".app-shell").bounding_box()
    page.set_viewport_size({"width": 402, "height": 874})
    page.evaluate("""() => {
      const viewport = window.visualViewport;
      const next = {width: 325, height: 820, offsetTop: 18, offsetLeft: 30};
      for (const [key, value] of Object.entries(next))
        Object.defineProperty(viewport, key, {configurable: true, get: () => value});
      viewport.dispatchEvent(new Event('resize'));
    }""")
    page.wait_for_function("""previous => {
      const r = document.querySelector('.app-shell').getBoundingClientRect();
      return Math.abs(previous.width-r.height)<1 && Math.abs(previous.height-r.width)<1;
    }""", arg=before)
    after = page.locator(".app-shell").bounding_box()
    assert abs(before["width"]-after["height"])<1 and abs(before["height"]-after["width"])<1, (before,after)
    # Restoring browser space cannot enlarge the already measured common fit.
    page.wait_for_timeout(250)
    page.evaluate("""() => {
      for (const key of ['width','height','offsetTop','offsetLeft']) delete window.visualViewport[key];
      window.visualViewport.dispatchEvent(new Event('resize'));
    }""")
    page.wait_for_timeout(300)
    larger = page.locator(".app-shell").bounding_box()
    assert abs(larger["width"]-after["width"])<1 and abs(larger["height"]-after["height"])<1
    page.get_by_role("button", name="Exit game view").tap()
    page.get_by_role("button", name="RESUME DINO DICE").wait_for()
    assert not errors, errors
    page.close()
    print("PASS measured visible browser area, offset pocket, orientation-neutral fit and touch exit", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser = pw.chromium.launch(**options)
        desktop_parity(browser)
        fallback_flow(browser)
        denied_flow(browser)
        portrait_payments(browser)
        portrait_history(browser)
        native_flow(browser)
        mobile_geometry(browser)
        orientation_flow(browser)
        orientation_pixels(browser)
        unequal_phone_pixels(browser)
        safe_area_flow(browser)
        visible_viewport_flow(browser)
        browser.close()
