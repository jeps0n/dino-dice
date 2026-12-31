"""Check all table message forms at three readout widths in a running dev server."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")
with sync_playwright() as pw:
    for engine in ("chromium", "webkit"):
        executable = os.getenv("CHROMIUM_EXECUTABLE") if engine == "chromium" else None
        browser_type = getattr(pw, engine)
        if not executable and not os.path.exists(browser_type.executable_path):
            print(f"SKIP {engine}: executable unavailable")
            continue
        browser = browser_type.launch(**({"executable_path": executable} if executable else {}))
        page = browser.new_page(viewport={"width": 1100, "height": 730}, reduced_motion="reduce")
        page.goto(URL.rstrip("/") + "/scripts/readout_fixture.html?messages")
        page.locator(".table-message").first.wait_for()
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(200)
        results = page.evaluate("""() => [...document.querySelectorAll('.table-message')].map(label => {
          const frame = label.parentElement;
          const style = getComputedStyle(label);
          const range = document.createRange();
          range.selectNodeContents(label);
          const ink = range.getBoundingClientRect(), f = frame.getBoundingClientRect();
          return {text: label.textContent, size: parseFloat(style.fontSize),
            lines: Math.round(label.offsetHeight / parseFloat(style.lineHeight)),
            fits: ink.left >= f.left + 1 && ink.right <= f.right - 1 &&
                  ink.top >= f.top && ink.bottom <= f.bottom};
        })""")
        assert len(results) > 100, len(results)
        assert all(item["lines"] <= 2 and item["fits"] for item in results), [
            item for item in results if item["lines"] > 2 or not item["fits"]
        ]
        print(f"PASS {engine}: {len(results)} message/width combinations, all within two lines, "
              f"minimum logical font {min(item['size'] for item in results):.2f}px")
        browser.close()
