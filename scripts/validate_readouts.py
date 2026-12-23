"""Run npm run dev, then this optional browser check against the readout fixture."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")
with sync_playwright() as pw:
    opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 1100, "height": 730}, reduced_motion="reduce")
    page.goto(URL.rstrip("/") + "/scripts/readout_fixture.html")
    page.locator(".readout-ink").first.wait_for()
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(150)
    results = page.evaluate("""() => [...document.querySelectorAll('.readout-ink')].map(label => {
      const frame = label.parentElement;
      const style = getComputedStyle(label);
      const canvas = document.createElement('canvas').getContext('2d');
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const ink = canvas.measureText(label.textContent);
      const marker = document.createElement('i');
      marker.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      label.append(marker);
      const baseline = marker.getBoundingClientRect().top;
      marker.remove();
      const r = label.getBoundingClientRect(), f = frame.getBoundingClientRect();
      const cx = r.left + (ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft)/2;
      const cy = baseline + (ink.actualBoundingBoxDescent - ink.actualBoundingBoxAscent)/2;
      return {text: label.textContent, size: parseFloat(style.fontSize),
        base: parseFloat(getComputedStyle(frame).fontSize), dx: cx-(f.left+f.right)/2,
        dy: cy-(f.top+f.bottom)/2, fits: r.left>=f.left-1 && r.right<=f.right+1};
    })""")
    assert len(results) == 8, results
    for item in results:
        assert abs(item["dx"]) <= 1.5 and abs(item["dy"] - 1.5) <= 1.5 and item["fits"], item
        if item["text"] in ("0.00", "999999.99", "Win 999999.99"):
            assert abs(item["size"]-item["base"]) < .1, item
    assert all(item["size"] < item["base"] for item in results if item["text"] == "12345678901234.56")
    print("PASS actual optical alignment, six-digit capacity, larger-value scaling", results)
    browser.close()
