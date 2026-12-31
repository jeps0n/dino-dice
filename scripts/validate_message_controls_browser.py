"""Check live feedback, accessible tooltips, responsive readout fit and adjustable chip outline."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import fund, fit, click
from validate_mobile_browser import IPHONE, FALLBACK

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")
SELECTORS = (".odds-suggestions-toggle", ".wager-limit-toggle", ".working-toggle")

with sync_playwright() as pw:
    options = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**options)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(URL)
    fund(page)
    assert page.locator("[role=tooltip]").count() == 3
    assert page.locator(".bet-zone[title], .roll[title]").count() == 0
    for selector in SELECTORS:
        button = page.locator(selector)
        tip = button.locator("[role=tooltip]")
        assert button.get_attribute("aria-describedby") == tip.get_attribute("id")
        page.mouse.move(1, 1)
        button.hover()
        page.wait_for_timeout(250)
        assert tip.get_attribute("data-visible") == "false"
        tip.locator("xpath=self::*[@data-visible='true']").wait_for()
        page.wait_for_timeout(150)
        assert tip.evaluate("e => getComputedStyle(e).opacity") == "1"
        box = tip.bounding_box()
        page.mouse.move(box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=8)
        assert tip.get_attribute("data-visible") == "true", selector
        pressed = button.get_attribute("aria-pressed")
        page.mouse.click(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
        assert button.get_attribute("aria-pressed") == pressed
        page.keyboard.press("Escape")
        assert tip.get_attribute("data-visible") == "false"
        page.mouse.move(1, 1)
        page.wait_for_timeout(150)
        page.keyboard.press("Tab")
        button.focus()
        assert tip.get_attribute("data-visible") == "true", selector
        page.keyboard.press("Escape")
        assert tip.get_attribute("data-visible") == "false"
        button.evaluate("e => e.blur()")
    print("PASS three linked tooltips: 500ms hover, pointer bridge, non-activating content, keyboard focus, Escape")
    # A blocked roll is still invalid and cannot consume tokens or produce history.
    old_history = page.locator(".history-cards").inner_text()
    page.locator(".roll").click(force=True)
    assert "Rolling requires" in page.locator(".win-display").inner_text()
    assert page.locator(".history-cards").inner_text() == old_history
    click(page, "field")
    token = page.locator('[data-bet="field"] .wager-token')
    result = token.evaluate("""e => {
      const face=e.querySelector('svg.wager-chip-face'), rim=face.querySelector('.wager-chip-perimeter'),
        marks=face.querySelector('.wager-chip-marks'), center=face.querySelector('.wager-chip-center');
      const rect=()=>[e,face].map(x=>{const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height]});
      const before=rect(), c=center.getBBox().width;
      const clips=[];
      for(const width of [1,1.5,2]){
        document.documentElement.style.setProperty('--wager-chip-outline-width',width+'px');
        clips.push({clip:getComputedStyle(marks).clipPath, same:JSON.stringify(rect())===JSON.stringify(before),
          center:center.getBBox().width, rim:rim.getBBox().width, fill:getComputedStyle(rim).fill});
      }
      document.documentElement.style.removeProperty('--wager-chip-outline-width');
      return {before,c,clips};
    }""")
    for width, sample in zip([1, 1.5, 2], result["clips"]):
        assert sample["same"] and sample["center"] == result["c"], result
        assert f"- {width}px" in sample["clip"] and sample["fill"] == "rgb(229, 201, 141)", result
    print("PASS 1/1.5/2px inward wager rim; unchanged outer bounds and gold center")
    for width, height in [(1920,1080),(1366,768),(800,600),(390,844)]:
        fit(page,width,height)
        page.locator('[data-bet="come"]').click(force=True)
        state=page.locator(".win-display").evaluate("""e=>{
          const t=e.querySelector('.table-message'),r=e.getBoundingClientRect(),
            range=document.createRange();range.selectNodeContents(t);
          const ink=range.getBoundingClientRect();
          return {width:r.width,fit:ink.left>=r.left&&ink.right<=r.right&&ink.top>=r.top&&ink.bottom<=r.bottom};
        }""")
        assert state["fit"],state
        print(f"PASS live phase feedback fits {width}x{height}; message width {state['width']:.2f}px")
    page.close()
    page=browser.new_page(viewport={"width":844,"height":390},is_mobile=True,has_touch=True,user_agent=IPHONE,
                          device_scale_factor=1,reduced_motion="reduce")
    page.add_init_script(FALLBACK)
    page.goto(URL)
    fund(page)
    button=page.locator(".odds-suggestions-toggle")
    button.tap()
    assert button.get_attribute("aria-pressed")=="false"
    assert button.locator("[role=tooltip]").get_attribute("data-visible")=="false"
    print("PASS touch toggles without sticky hover")
    browser.close()
