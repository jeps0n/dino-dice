"""Measure actual cabinet geometry on funded empty and occupied tables.

Run a production preview before invoking this script. Supports both device
orientations, with logical cabinet pixels used for every tolerance. Set
DINO_DICE_COMPARISON_URL to measure a second local build with identical inputs.
"""
import json
import os
from playwright.sync_api import sync_playwright
from validate_browser import URL, READOUT_ALIGNMENT, TOKEN_FACE_GEOMETRY, fund, click
from validate_mobile_browser import IPHONE, FALLBACK

COMPARISON_URL = os.getenv("DINO_DICE_COMPARISON_URL")

MEASURE = r"""() => {
 const $ = selector => document.querySelector(selector);
 const shell = $('.app-shell'), sh = shell.getBoundingClientRect();
 const rotated = !!shell.closest('.mobile-cabinet') && matchMedia('(orientation: portrait)').matches;
 const scale = (rotated ? sh.height : sh.width) / parseFloat(getComputedStyle(shell).width);
 const rect = el => {
   const r = el.getBoundingClientRect();
   const x = rotated ? sh.bottom - r.bottom : r.left - sh.left;
   const y = rotated ? r.left - sh.left : r.top - sh.top;
   const w = (rotated ? r.height : r.width) / scale, h = (rotated ? r.width : r.height) / scale;
   return {left:x/scale, top:y/scale, right:x/scale+w, bottom:y/scale+h, width:w, height:h};
 };
 const cx = r => (r.left+r.right)/2, cy = r => (r.top+r.bottom)/2;
 const near = (a,b) => Math.abs(a-b) <= .5;
 const errors = [], check = (condition, message) => {if (!condition) errors.push(message);};
 const surface = rect($('.surface')), dcFrame = rect($('.dont-come-column'));
 const s = getComputedStyle($('.surface')), anchor = rect($('[data-puck-anchor="off"]'));
 const reset = $('.reset-point'), circle = rect($('.wager-limit-toggle'));
 const region = {left:Math.max(anchor.right, reset ? rect(reset).right : anchor.right),
   right:surface.right-parseFloat(s.borderRightWidth),
   top:surface.top+parseFloat(s.borderTopWidth), bottom:dcFrame.top};
 const dx = cx(circle)-cx(region), dy = cy(circle)-cy(region);
 check(near(dx,0)&&near(dy,0),'(?) center error '+JSON.stringify({dx,dy,region,circle}));
 check(near(circle.width,24)&&near(circle.height,24),'(?) diameter');
 check(circle.left >= region.left-.5 && circle.right <= region.right+.5 &&
       circle.top >= region.top-.5 && circle.bottom <= region.bottom+.5,'(?) outside clearance');
 const overlap = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 &&
   Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
 check(!overlap(circle,rect($('.puck'))),'(?) overlaps puck');
 if (reset) check(!overlap(circle,rect(reset)),'(?) overlaps reset');
 const come = rect($('[data-bet="come"]')), dc = rect($('[data-bet="dont-come"]'));
 const areas = [come.width*come.height,dc.width*dc.height];
 const areaError = Math.abs(areas[0]-areas[1])/areas[0]*100;
 check(areaError<=.25,'COME/DC area mismatch '+areaError);
 const columns = [];
 for (const column of document.querySelectorAll('.number-column')) {
   const frame = rect(column), lay = rect(column.querySelector('.lay')), pair = rect(column.querySelector('.place-buy'));
   const gaps = [lay.top-frame.top,frame.bottom-pair.bottom];
   check(near(gaps[0],gaps[1]) && gaps[1]>=4.5,'felt perimeter mismatch '+column.dataset.point+' '+gaps);
   check(near(lay.height,pair.height),'Lay/Place-Buy height mismatch');
   const rows=[...column.querySelectorAll('.travel-row')], a=rect(rows[0]), b=rect(rows[1]);
   check(near(a.height,b.height),'Travel row heights differ');
   for (const row of [...rows,column.querySelector('.place-buy')]) {
     const children=[...row.querySelectorAll('.bet-zone')].map(rect);
     check(near(children[0].width,children[1].width)&&near(children[0].height,children[1].height),'paired cell dimensions differ');
   }
   for (const zone of column.querySelectorAll('.bet-zone')) {
     const z=rect(zone), l=rect(zone.querySelector('.zone-label'));
     check(near(l.left-z.left,5)&&near(l.top-z.top,3),'inconsistent label inset '+zone.dataset.bet);
     const token=zone.querySelector('.wager-token');
     if(token) {
       const t=rect(token), amount=rect(token.querySelector('.token-value'));
       check(t.left>=z.left-.5&&t.right<=z.right+.5&&t.top>=z.top-.5&&t.bottom<=z.bottom+.5,'token outside '+zone.dataset.bet);
       check(amount.left>=t.left+2-.5&&amount.right<=t.right-2+.5,'token numeral outside core '+zone.dataset.bet);
     }
   }
   columns.push({point:column.dataset.point,gaps,outerHeight:lay.height,travelHeight:a.height});
 }
 const amp = $('.specialty-connector');
 if(amp) {
   const dummy=document.createElement('span'); dummy.style.color='var(--muted)'; amp.append(dummy);
   check(getComputedStyle(amp).color===getComputedStyle(dummy).color,'specialty connector color');dummy.remove();
 }
 check(sh.left>=-.5 && sh.top>=-.5 && sh.right<=innerWidth+.5 && sh.bottom<=innerHeight+.5,'cabinet outside viewport');
 for (const e of [document.documentElement,document.body]) {
   check(e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1,'document overflow');
 }
 // All unchanged components and wager/token anchors are protected as rectangles.
 const stable = [...document.querySelectorAll('.reset-point,.app-shell,.machine,.outer-header,.upper-deck,.surface,.table-main,.control-deck,.collection-frame,.bet-zone,.puck,.wager-token,.zone-label,.wager-limit-toggle,.chip,.pocket-access,.clear,.roll,.table-limit-summary')]
   .map(e=>({id:e.dataset.bet||e.className, ...rect(e)}));
 const horizontal = ['.brand h1','.win-display','.game-tokens','.pocket-all','.total-wager','.working-control','.last-bet','.last-win']
   .map(selector=>({id:selector,left:rect($(selector)).left,width:rect($(selector)).width}));
 return {errors,dx,dy,region,circle,areas,areaError,columns,stable,horizontal,occupied:document.querySelectorAll('.bet-zone.occupied').length};
}"""

def sample(page, label, enforce):
    page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
    data = page.evaluate(MEASURE)
    data["readouts"] = page.evaluate(READOUT_ALIGNMENT)
    data["errors"] += data["readouts"]["errors"]
    if enforce:
        data["errors"] += page.evaluate(TOKEN_FACE_GEOMETRY)
    report = {k: v for k, v in data.items() if k not in ("stable", "horizontal")}
    print(label, json.dumps(report, separators=(",", ":")), flush=True)
    if enforce:
        assert not data["errors"], data["errors"]
    return data


def compare(first, second, label):
    worst = 0
    for key in ("stable", "horizontal"):
        assert len(first[key]) == len(second[key]), (label, key, "element count")
        for a, b in zip(first[key], second[key]):
            assert a["id"] == b["id"], (label, key, a["id"], b["id"])
            for prop in a.keys() - {"id"}:
                delta = abs(a[prop] - b[prop])
                worst = max(worst, delta)
                assert delta <= .5, (label, a["id"], prop, a[prop], b[prop], delta)
    header_groups = (".brand h1", ".win-display", ".game-tokens", ".pocket-all")
    for selector in header_groups:
        a, b = (sample["readouts"]["groups"][selector] for sample in (first, second))
        assert abs(a["h"] - b["h"]) <= .5, (label, selector, "height")
        expected = -a["error"]
        assert abs((b["y"] - a["y"]) - expected) <= .5, (label, selector, "center correction", expected)
    print(label, "maximum protected geometry movement:", worst, "cabinet px", flush=True)


def scenario(browser, width, height, mobile, url, enforce=True):
    options = {"viewport":{"width":width,"height":height}, "reduced_motion":"reduce"}
    if mobile:
        options.update(is_mobile=True,has_touch=True,user_agent=IPHONE,
                       screen={"width":max(width,height),"height":min(width,height)})
    page = browser.new_page(**options)
    page.add_init_script(FALLBACK + "Math.random=()=>.7;")
    errors=[]
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(url)
    fund(page)
    name=f"{width}x{height} {'mobile' if mobile else 'desktop'} {url}"
    empty=sample(page,name+" empty",enforce)
    page.get_by_role("button",name="Select 1 token denomination").click()
    for point in (4,5,6,8,9,10):
        for family in (("lay",) if point in (5,6,9) else ("place","buy")):
            click(page,f"{family}-{point}")
    for wager in ("field","hard-4","any-seven","horn-2"):
        click(page,wager)
    occupied=sample(page,name+" occupied",enforce)
    assert occupied["occupied"]>=10
    assert abs(occupied["areas"][0]-empty["areas"][0])<1
    assert abs(occupied["areas"][1]-empty["areas"][1])<1
    page.get_by_role("button",name="Show wager limits").click()
    limits=sample(page,name+" limits",enforce)
    page.get_by_role("button",name="Show wager limits").click()
    # Establish a point without a contract so the reset control is also exercised.
    page.locator('.clear').click()
    page.get_by_role('button',name='Clear All Bets').click()
    assert not page.locator('.bet-zone.occupied').count()
    click(page,"any-seven")
    page.locator('.roll').click()
    page.locator('.puck.on[data-phase="rest"]').wait_for()
    page.locator('.reset-point').wait_for()
    active=sample(page,name+" active point",enforce)
    assert not errors,errors
    page.close()
    return (empty,occupied,limits,active)

if __name__ == "__main__":
    with sync_playwright() as pw:
        exe=os.getenv("CHROMIUM_EXECUTABLE")
        browser=pw.chromium.launch(**({"executable_path":exe} if exe else {}))
        for viewport in [(1920,1080,False),(1920,928,False),(1366,768,False),(960,900,False),
                         (800,600,False),(874,402,True),(402,874,True),(780,340,True),(340,780,True)]:
            reference = scenario(browser,*viewport,COMPARISON_URL,enforce=False) if COMPARISON_URL else None
            result = scenario(browser,*viewport,URL)
            if reference:
                for state,a,b in zip(("empty","occupied","limits","active point"),reference,result):
                    compare(a,b,f"{viewport} {state}")
        browser.close()
