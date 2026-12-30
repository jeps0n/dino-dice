"""Cross-engine touch activation and mobile containment against production preview."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import URL
from validate_mobile_browser import IPHONE, FALLBACK, CENTERED

with sync_playwright() as pw:
    for engine in ("chromium", "webkit"):
        kind = getattr(pw, engine)
        executable = os.getenv("CHROMIUM_EXECUTABLE") if engine == "chromium" else None
        if not executable and not os.path.exists(kind.executable_path):
            print(f"SKIP {engine}: executable unavailable")
            continue
        browser = kind.launch(**({"executable_path": executable} if executable else {}))
        page = browser.new_page(viewport={"width": 874, "height": 402},
                                screen={"width": 874, "height": 402},
                                user_agent=IPHONE, is_mobile=True, has_touch=True,
                                reduced_motion="reduce")
        page.add_init_script(FALLBACK + "Math.random = () => .7;")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL)
        page.get_by_role("button", name="My Pocket", exact=True).tap()
        page.get_by_role("button", name="Stage 100 tokens").tap()
        page.get_by_role("button", name="Add Tokens").tap()
        page.get_by_role("button", name="Close pocket").tap()
        field = page.locator('[data-bet="field"]')
        reference_size = None
        for width, height in [(874, 402), (402, 874), (874, 402)]:
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_function(CENTERED)
            page.wait_for_function("""portrait => {
              const r = document.querySelector('.app-shell').getBoundingClientRect();
              return (r.width < r.height) === portrait;
            }""", arg=height > width)
            page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            shell = page.locator(".app-shell").bounding_box()
            size = sorted([shell["width"], shell["height"]])
            if reference_size is None:
                reference_size = size
            else:
                assert max(abs(a-b) for a,b in zip(reference_size,size)) < .1, (engine, reference_size, size)
            bounds = field.bounding_box()
            assert bounds
            x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2
            previous = int(field.locator(".token-value").inner_text()) if field.locator(".token-value").count() else 0
            for _ in range(20):
                page.touchscreen.tap(x, y)
            assert field.locator(".token-value").inner_text() == str(previous + 20)
            assert page.evaluate("Math.abs(visualViewport.scale - 1) < .001")
            assert page.evaluate(CENTERED)
        # Preserve keyboard/mouse activation, and reject insufficient funds.
        field.focus()
        page.keyboard.press("Enter")
        assert field.locator(".token-value").inner_text() == "61"
        field.click()
        assert field.locator(".token-value").inner_text() == "62"
        page.get_by_role("button", name="Select 100 token denomination").tap()
        field.tap()
        assert field.locator(".token-value").inner_text() == "62"
        assert page.locator(".table-message").inner_text() == "Not enough Game Tokens."
        assert not errors, errors
        print(f"PASS {engine}: 60 touches across orientation changes, keyboard/mouse, rejected wager, no zoom")
        browser.close()
