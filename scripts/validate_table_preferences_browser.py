"""Deterministic preference, session and geometry checks against the dev server.
Set CHROMIUM_EXECUTABLE for a locally installed Chromium. DINO_DICE_BASELINE_URL
optionally compares the existing cabinet against an unchanged running baseline.
"""
import os
from playwright.sync_api import sync_playwright
from validate_browser import VIEWPORTS, GEOMETRY, READOUT_ALIGNMENT, fit, fund, click
from validate_payments_browser import arm
from validate_alignment_browser import MEASURE
from validate_mobile_browser import IPHONE, FALLBACK
from validate_wager_limits_browser import BAND_GEOMETRY, READOUT_GEOMETRY

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")
BASELINE = os.getenv("DINO_DICE_BASELINE_URL")
TOGGLES = """() => {
  const $ = s => document.querySelector(s);
  const r = s => $(s).getBoundingClientRect();
  const shell = $('.app-shell'), sh = shell.getBoundingClientRect();
  const rotated = !!shell.closest('.mobile-cabinet') && matchMedia('(orientation: portrait)').matches;
  const scale = (rotated ? sh.height : sh.width) / shell.offsetWidth;
  const rect = s => {
    const a = r(s);
    return rotated ? {x:(sh.bottom-a.bottom)/scale,y:(a.left-sh.left)/scale,w:a.height/scale,h:a.width/scale}
      : {x:(a.left-sh.left)/scale,y:(a.top-sh.top)/scale,w:a.width/scale,h:a.height/scale};
  };
  const q=rect('.wager-limit-toggle'), o=rect('.odds-suggestions-toggle');
  const m=rect('.win-display'), g=rect('.game-tokens'), h=rect('.shell-header');
  const region=rect('.wager-limit-clearance');
  const error = Math.max(Math.abs(q.x+q.w/2-region.x-region.w/2),
    Math.abs(q.y+q.h/2-region.y-region.h/2),Math.abs(o.y+o.h/2-h.y-h.h/2),
    Math.abs(o.x-m.x-m.w-12));
  return {error, sizes:[q.w,q.h,o.w,o.h], clear:[o.x-m.x-m.w,g.x-o.x-o.w],
    scroll:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1};
}"""
SNAPSHOT = """() => [...document.querySelectorAll(
  '.machine,.brand h1,.win-display,.header-balances,.upper-deck,.surface,.control-deck,.bet-zone,.wager-token,.chip,.puck,.wager-limit-toggle'
)].map(e=>{const r=e.getBoundingClientRect();return [e.dataset.bet||e.className,r.x,r.y,r.width,r.height]})"""

def toggle(page, name):
    return page.get_by_role("button", name=name, exact=True)

def check_geometry(page):
    result = page.evaluate(TOGGLES)
    assert result["error"] <= .5 and min(result["clear"]) >= 0, result
    assert all(abs(size-24) <= .15 for size in result["sizes"]), result
    assert not result["scroll"], result
    issues = page.evaluate(MEASURE)["errors"] if page.locator(".mobile-cabinet").count() else page.evaluate(GEOMETRY)
    assert not issues, issues
    assert not page.evaluate(READOUT_ALIGNMENT)["errors"], page.evaluate(READOUT_ALIGNMENT)
    return result

def insert(page, amount=5):
    toggle(page, "My Pocket").click()
    toggle(page, f"Stage {amount} tokens").click()
    toggle(page, "Add Tokens").click()
    toggle(page, "Close pocket").click()

def roll(page, a, b):
    count = page.locator(".history-card:not(.empty)").count()
    arm(page, a, b)
    page.locator(".roll").click()
    page.wait_for_function("count => document.querySelectorAll('.history-card:not(.empty)').length > count", arg=count)
    page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")

def choose(page, name, value):
    button = toggle(page, name)
    state=str(value).lower()
    if button.get_attribute("aria-pressed") != state:
        button.click()
    button.locator(f"xpath=self::*[@aria-pressed='{state}']").wait_for()

def set_preferences(page, working):
    choose(page, "Odds Suggestions", False)
    choose(page, "Show wager limits", True)
    toggle(page, "Select 5 token denomination").click()
    page.get_by_role("tab", name="HOP BETS").click()
    if (page.locator(".working-readout strong").inner_text() == "ON") != working:
        page.locator(".working-toggle").click()

def preferences(page, suggestions, limits, chip, tab, working):
    assert page.locator(".odds-suggestions-toggle").get_attribute("aria-pressed") == str(suggestions).lower()
    assert page.locator(".wager-limit-toggle").get_attribute("aria-pressed") == str(limits).lower()
    assert page.locator(".chip.selected").get_attribute("data-value") == str(chip)
    assert page.locator('[role="tab"][aria-selected="true"]').get_attribute("id") == f"specialty-tab-{tab}"
    assert page.locator(".working-readout strong").inner_text() == ("ON" if working else "OFF")

def history(page):
    return page.locator(".history-cards").inner_text(), page.locator(".dice-pair").get_attribute("data-faces"), page.locator(".puck").get_attribute("aria-label")

def check_session(browser, point):
    page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
    page.clock.install()
    page.goto(URL)
    insert(page)
    preferences(page, True, False, 1, "classic", False)
    toggle(page, "Select 5 token denomination").click()
    click(page, "field")
    # A zero available balance with an occupied wager cannot close the table.
    page.clock.fast_forward(35000)
    assert not page.locator(".attract-screen").count()
    roll(page, *( (4,4) if point else (3,4) ))
    assert page.locator(".game-tokens strong").inner_text() == "0.00"
    set_preferences(page, not point)
    previous = history(page)
    page.clock.fast_forward(21000)
    page.wait_for_function("document.querySelector('.win-display').textContent.includes('Table session closes')")
    preferences(page, False, True, 5, "hop", not point)
    # Funding before expiry cancels the countdown, with the pocket open.
    toggle(page, "My Pocket").click()
    page.clock.fast_forward(3000)
    assert not page.locator(".attract-screen").count()
    toggle(page, "Stage 5 tokens").click()
    toggle(page, "Add Tokens").click()
    toggle(page, "Close pocket").click()
    preferences(page, False, True, 5, "hop", not point)
    assert history(page) == previous
    click(page, "field")
    roll(page, *( (3,3) if point else (3,4) ))
    set_preferences(page, not point)
    previous = history(page)
    toggle(page, "My Pocket").click()
    page.clock.fast_forward(31000)
    page.locator(".attract-screen").wait_for()
    assert page.locator(".pocket-dialog[open]").count() == 1
    toggle(page, "Close pocket").click()
    preferences(page, True, False, 1, "classic", point)
    assert history(page) == previous
    insert(page)
    preferences(page, True, False, 1, "classic", point)
    assert history(page) == previous
    assert page.locator(".reset-point").count() == int(point)
    if point:
        assert page.locator('[data-bet="pass"]').get_attribute("aria-disabled") == "true"
    toggle(page, "Select 5 token denomination").click()
    click(page, "field")
    assert page.locator(".roll").is_enabled()
    print(f"PASS session cancellation, expiry behind open pocket and retained {'point 8' if point else 'come-out'}", flush=True)
    page.close()

def check_offers(browser):
    page=browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
    page.goto(URL)
    fund(page)
    for selector, tooltip in [
        (".odds-suggestions-toggle", "Odds Suggestions: ON"),
        (".wager-limit-toggle", "Wager Limits: OFF"),
        (".working-toggle", "Applies to Place, Buy, Lay, Hardways, and Odds bets.")
    ]:
        button = page.locator(selector)
        button.hover()
        assert button.locator("[role=tooltip]").text_content() == tooltip
        button.locator('[role=tooltip][data-visible=true]').wait_for()
    choose(page,"Odds Suggestions",False)
    toggle(page,"Select 5 token denomination").click()
    click(page,"pass")
    roll(page,3,3)
    assert not page.locator(".odds-dialog[open]").count()
    click(page,"pass-odds")
    assert page.locator('[data-bet="pass-odds"] .token-value').inner_text()=="5"
    click(page,"come")
    roll(page,4,5)
    assert not page.locator(".odds-dialog[open]").count()
    choose(page,"Odds Suggestions",True)
    assert not page.locator(".odds-dialog[open]").count()
    click(page,"come")
    roll(page,2,3)
    page.locator(".odds-dialog[open]").wait_for()
    assert "Come 5" in page.locator(".odds-dialog h2").inner_text()
    print("PASS disabled and re-enabled odds prompts; manual odds remain legal",flush=True)
    page.close()

def check_win_occlusion(browser, width, height, mobile=False):
    portrait = mobile and height > width
    # The developer helper measures the landscape dialog. Arm before rotating.
    viewport = {"width":height,"height":width} if portrait else {"width":width,"height":height}
    options = dict(viewport=viewport, reduced_motion="no-preference")
    if mobile:
        options.update(is_mobile=True, has_touch=True, device_scale_factor=1, user_agent=IPHONE)
    page = browser.new_page(**options)
    if mobile:
        page.add_init_script(FALLBACK)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL)
    fund(page)
    button=toggle(page,"Odds Suggestions")
    # The native button remains keyboard accessible without a separate state.
    button.focus()
    page.keyboard.press("Space")
    assert button.get_attribute("aria-pressed") == "false"
    page.keyboard.press("Enter")
    assert button.get_attribute("aria-pressed") == "true"
    toggle(page,"Select 5 token denomination").click()
    click(page,"field")
    arm(page,2,2)
    if portrait:
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
        check_geometry(page)
    fixed=button.bounding_box()
    page.evaluate("""() => {
      const toggle=document.querySelector('.odds-suggestions-toggle');
      const win=document.querySelector('.win-display');
      const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
      const samples=[];
      window.winSamples=samples;
      let started=false;
      function sample(){
        const active=win.classList.contains('win-active');
        const t=toggle.getBoundingClientRect(),w=win.getBoundingClientRect();
        const x=t.x+t.width/2,y=t.y+t.height/2;
        const covered=x>w.left&&x<w.right&&y>w.top&&y<w.bottom;
        const target=document.elementFromPoint(x,y);
        const style=getComputedStyle(toggle);
        samples.push({active, toggle:rect(toggle), win:rect(win), covered,
          hitWin:win.contains(target), hitToggle:toggle.contains(target),
          visible:style.visibility==='visible'&&style.opacity==='1'&&style.display!=='none',
          disabled:toggle.disabled, background:style.backgroundColor});
        started=started||active;
        if(!started||active) requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    }""")
    page.locator(".roll").click()
    page.wait_for_function("window.winSamples.some(s=>s.active&&s.covered&&s.hitWin)")
    # The opaque winning display intercepts a real pointer at the toggle center.
    x,y=fixed["x"]+fixed["width"]/2,fixed["y"]+fixed["height"]/2
    if mobile:
        page.touchscreen.tap(x,y)
    else:
        page.mouse.click(x,y)
    assert button.get_attribute("aria-pressed") == "true"
    page.wait_for_function("window.winSamples.some(s=>s.active)&&!window.winSamples.at(-1).active")
    samples=page.evaluate("window.winSamples")
    active=[s for s in samples if s["active"]]
    assert len(active)>10, len(active)
    origin=[fixed[k] for k in ("x","y","width","height")]
    drift=max(abs(a-b) for s in samples for a,b in zip(s["toggle"],origin))
    assert drift<=.15,drift
    assert all(s["visible"] and not s["disabled"] for s in samples)
    assert len({s["background"] for s in samples})==1
    assert all(s["hitWin"] and not s["hitToggle"] for s in active if s["covered"])
    first_cover=next(i for i,s in enumerate(active) if s["covered"])
    assert any(not s["covered"] and s["hitToggle"] for s in active[:first_cover]), "No natural growth"
    assert any(not s["covered"] and s["hitToggle"] for s in active[first_cover+1:]), "No natural contraction"
    assert active[0]["win"]!=max(active,key=lambda s:s["win"][2]*s["win"][3])["win"]
    assert samples[-1]["hitToggle"] and not samples[-1]["covered"]
    assert button.get_attribute("aria-pressed")=="true"
    button.click()
    assert button.get_attribute("aria-pressed")=="false"
    assert page.locator(".last-win strong").inner_text()=="10.00"
    assert not errors,errors
    print(f"PASS natural win occlusion {width}x{height} mobile={mobile}: {len(active)} frames, toggle drift={drift:.3f}px",flush=True)
    page.close()


def check_page(page, sizes, baseline=None, mobile=False):
    fund(page)
    if baseline:
        fund(baseline)
    for occupied in (False, True):
        if occupied:
            for p in [page]+([baseline] if baseline else []):
                for id in ("pass","field","hard-6","place-4"):
                    click(p,id)
        for w,h in sizes:
            for p in [page]+([baseline] if baseline else []):
                if mobile:
                    p.set_viewport_size({"width":w,"height":h})
                    p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
                else:
                    fit(p,w,h)
            before=page.evaluate(SNAPSHOT)
            for enabled in (True, False):
                choose(page,"Odds Suggestions",enabled)
                choose(page,"Show wager limits",enabled)
                page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                colors = page.evaluate("""() => {
                  const color = e => {const s=getComputedStyle(e);return [s.backgroundColor,s.borderColor,s.color]};
                  return ['.odds-suggestions-toggle','.wager-limit-toggle'].map(s=>color(document.querySelector(s)));
                }""")
                assert colors[0] == colors[1], colors
                result=check_geometry(page)
                assert page.evaluate(SNAPSHOT)==before
            if baseline:
                a,b=([item for item in p.evaluate(SNAPSHOT) if 'win-display' not in item[0]] for p in (page,baseline))
                assert len(a)==len(b),(w,h,len(a),len(b))
                assert all(max(abs(x-y) for x,y in zip(aa[1:],bb[1:]))<=.15 for aa,bb in zip(a,b)),(w,h)
            choose(page,"Show wager limits",True)
            page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            bands=page.evaluate(BAND_GEOMETRY)
            assert all(abs(v["gap"]-3)<=.5 and v["within"] for v in bands.values()),bands
            overlaps=page.evaluate(READOUT_GEOMETRY)
            assert not overlaps,overlaps
            choose(page,"Show wager limits",False)
            print(f"PASS {'mobile' if mobile else 'desktop'} {w}x{h} occupied={occupied} center error={result['error']:.3f}px",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        opts={"executable_path":os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
        browser=pw.chromium.launch(**opts)
        errors=[]
        page=browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce")
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL)
        base=browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce") if BASELINE else None
        if base: base.goto(BASELINE)
        check_page(page,VIEWPORTS,base)
        page.close()
        if base: base.close()
        def mobile_page(url):
            p=browser.new_page(viewport={"width":844,"height":390},is_mobile=True,has_touch=True,
              device_scale_factor=1,user_agent=IPHONE,reduced_motion="reduce")
            p.add_init_script(FALLBACK)
            p.on("pageerror",lambda e:errors.append(str(e)))
            p.goto(url)
            return p
        page=mobile_page(URL)
        base=mobile_page(BASELINE) if BASELINE else None
        check_page(page,[(844,390),(390,844)],base,mobile=True)
        page.close()
        if base: base.close()
        for width,height,mobile in [(1440,900,False),(800,600,False),(844,390,True),(390,844,True)]:
            check_win_occlusion(browser,width,height,mobile)
        check_offers(browser)
        check_session(browser,True)
        check_session(browser,False)
        assert not errors,errors
        browser.close()
