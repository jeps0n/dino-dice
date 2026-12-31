"""Check expanded hit targets, point-reset history and mobile dialog consistency.

Run against a production preview. Rendered samples are in cabinet coordinates,
so portrait fallback uses the same targets as the landscape cabinet.
"""
import os
from playwright.sync_api import sync_playwright
from validate_browser import URL
from validate_mobile_browser import IPHONE, FALLBACK

SAMPLE = r"""() => {
 const sh=document.querySelector('.app-shell').getBoundingClientRect(),s=Number(getComputedStyle(document.querySelector('.app-shell')).getPropertyValue('--fit-scale')),rot=sh.height>sh.width;
 const point=(e,dx,dy)=>{const r=e.getBoundingClientRect(),cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;return rot?[cx+dy*s,cy-dx*s]:[cx+dx*s,cy+dy*s];};
 const tests=[],sel=(q)=>document.querySelector(q);
 const test=(el,dx,dy)=>{const xy=point(el,dx,dy),actual=document.elementFromPoint(...xy)?.closest('button');tests.push({expected:el.dataset.bet||el.getAttribute('aria-label'),actual:actual?.dataset.bet||actual?.getAttribute('aria-label')||null,xy,pass:el===actual});};
 for(let p of [4,5,6,8,9,10]){
  for(let id of ['lay-'+p,'dont-come-'+p+'-odds','dont-come-'+p,'come-'+p+'-odds','come-'+p,'place-'+p,'buy-'+p]){
   let e=sel('[data-bet="'+id+'"]'),r=e.getBoundingClientRect(),w=(rot?r.height:r.width)/s,h=(rot?r.width:r.height)/s;
   let side=id.startsWith('lay')?0:/(odds|place-\d+)$/.test(id)?-1:1;
   if(!side){test(e,-w/2-3,0);test(e,w/2+3,0)}
   else {test(e,side*(w/2+3),0);test(e,-side*(w/2-2),0)}
   if(id.startsWith('dont-come'))test(e,0,h/2+2);
   if(id.startsWith('come-'))test(e,0,-h/2-2);
  }
 }
 for(let id of ['come','field','big-6','big-8','pass','dont-pass','pass-odds','dont-pass-odds']){
  let e=sel('[data-bet="'+id+'"]'),r=e.getBoundingClientRect(),h=(rot?r.width:r.height)/s;
  test(e,0,-h/2-2);test(e,0,h/2+2);
 }
 let q=sel('.wager-limit-toggle'), hit=getComputedStyle(q,'::before');
 const dx=Math.min(20,parseFloat(hit.width)/2-1),dy=Math.min(20,parseFloat(hit.height)/2-1);
 for(let x of [-dx,dx])for(let y of [-dy,dy])test(q,x,y);
 for(let id of ['bonus-small','bonus-all','bonus-tall']){let e=sel('[data-bet="'+id+'"]');for(let x of [-19,19])for(let y of [-19,19])test(e,x,y);}
 return tests;
}"""

INTERIOR = """() => {
 const errors=[], zones=[...document.querySelectorAll('.bet-zone')];
 for(const e of zones) {
  const r=e.getBoundingClientRect();let n=0,other=0,blank=0;
  for(let i=1;i<=9;i++)for(let j=1;j<=9;j++){
   const x=r.left+r.width*i/10,y=r.top+r.height*j/10,t=document.elementFromPoint(x,y)?.closest('button');
   if(t===e)n++;else if(t)other++;else blank++;
  }
  if(other && !e.className.includes('horn-'))errors.push([e.dataset.bet,n,other,blank]);
 }
 return errors;
}"""

def clearance(page):
    return page.evaluate("""() => {const R=e=>e.getBoundingClientRect(),eps=.6;let errors=[]; const sh=R(document.querySelector('.app-shell'));for(const e of document.querySelectorAll('.bet-zone,.wager-token,.number-cell strong,.puck,.app-shell button')){const r=R(e);if(r.left<sh.left-eps||r.right>sh.right+eps||r.top<sh.top-eps||r.bottom>sh.bottom+eps) errors.push('cabinet '+(e.dataset.bet||e.className));if(e.matches('.wager-token,.number-cell strong')){const p=R(e.closest('.bet-zone,.number-cell'));if(r.left<p.left-eps||r.right>p.right+eps||r.top<p.top-eps||r.bottom>p.bottom+eps)errors.push('bounds '+(e.closest('.bet-zone')?.dataset.bet||e.className));}}const q=R(document.querySelector('.wager-limit-toggle')),p=R(document.querySelector('.puck'));if(Math.min(q.right,p.right)-Math.max(q.left,p.left)>0&&Math.min(q.bottom,p.bottom)-Math.max(q.top,p.top)>0)errors.push('puck/limit collision');return errors;}""")

def check(browser, width, height, mobile):
    options = {"viewport": {"width": width, "height": height}, "reduced_motion": "reduce"}
    if mobile:
        options.update(is_mobile=True, has_touch=True, user_agent=IPHONE,
                       screen={"width": max(width, height), "height": min(width, height)})
    page = browser.new_page(**options)
    page.add_init_script(FALLBACK + "Math.random = () => .7;")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.get_by_role("button", name="My Pocket", exact=True).click()
    pocket = page.locator(".pocket-dialog")
    first = pocket.bounding_box()
    if mobile:
        page.set_viewport_size({"width": height, "height": width})
        page.wait_for_timeout(200)
        second = pocket.bounding_box()
        assert abs(first["width"] - second["width"]) < .15
        assert abs(first["height"] - second["height"]) < .15
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(200)
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    samples = page.evaluate(SAMPLE)
    assert all(sample["pass"] for sample in samples), [s for s in samples if not s["pass"]]
    assert not page.evaluate(INTERIOR)
    page.get_by_role("tab", name="HOP BETS", exact=False).click()
    assert not page.evaluate(INTERIOR)
    page.get_by_role("tab", name="HARDWAYS", exact=False).click()
    if mobile:
        near = next(s for s in samples if s["expected"] == "lay-9")
        for _ in range(20):
            page.touchscreen.tap(*near["xy"])
        assert page.locator('[data-bet="lay-9"] .token-value').inner_text() == "20"
        assert page.locator(".bet-zone.occupied").count() == 1
        assert page.evaluate("visualViewport.scale") == 1
        page.locator(".clear").click()
        page.locator(".clear").click()
    for _ in range(3):
        page.locator('[data-bet="field"]').click()
    page.get_by_role("button", name="Show wager limits").click()
    page.locator(".roll").click()
    page.locator(".reset-point").wait_for(timeout=15000)
    page.get_by_role("button", name="Show wager limits").click()
    page.locator(".reset-point").click()
    page.wait_for_timeout(200)
    assert page.locator(".puck").inner_text() == "OFF"
    assert page.locator(".history-card").first.get_attribute("aria-label") == "Reset point"
    assert page.locator(".history-card").nth(1).get_attribute("aria-label") == "Rolled 10"
    assert not page.locator(".reset-point").count()
    assert not clearance(page), clearance(page)
    # A new point generates an odds offer. Its rendered size must remain
    # consistent when the whole cabinet rotates, unlike the upright pocket.
    if mobile:
        for _ in range(3):
            page.locator('[data-bet="pass"]').click()
        page.locator(".roll").click()
        odds = page.locator(".odds-dialog[open]")
        odds.wait_for(timeout=15000)
        first = odds.bounding_box()
        page.set_viewport_size({"width": height, "height": width})
        page.wait_for_timeout(200)
        second = odds.bounding_box()
        assert abs(first["width"] - second["height"]) < .15
        assert abs(first["height"] - second["width"]) < .15
        page.get_by_role("button", name="NO ODDS").click()
        assert not odds.count()
    assert not errors, errors
    print(f"PASS {width}x{height}: {len(samples)} touch samples, reset history and clearance", flush=True)
    page.close()

if __name__ == "__main__":
    with sync_playwright() as pw:
        executable = os.getenv("CHROMIUM_EXECUTABLE")
        browser = pw.chromium.launch(**({"executable_path": executable} if executable else {}))
        for viewport in [(1920, 1080, False), (1366, 768, False), (960, 900, False),
                         (800, 600, False), (874, 402, True), (402, 874, True),
                         (780, 340, True), (340, 780, True)]:
            check(browser, *viewport)
        browser.close()
