"""Rendered layout and modal regression across Chromium, Firefox and WebKit.

Run a dev server for the project and, optionally, the unchanged release at
DINO_DICE_BASELINE_URL. BROWSER_ENGINES selects a comma-separated subset.
The *_EXECUTABLE variables optionally identify local browser installations.
"""
import math
import os
from playwright.sync_api import sync_playwright
from validate_browser import fund, click
from validate_mobile_browser import IPHONE, FALLBACK
from validate_payment_destinations_browser import CAPTURE, distance

URL = os.getenv("DINO_DICE_DEV_URL", "http://localhost:5173/")
BASELINE = os.getenv("DINO_DICE_BASELINE_URL")
TABS = ("HARDWAYS & PROPS", "HOP BETS")
AUDIT = """async mobile => {
  const {cabinetBounds} = await import('/src/layout/cabinetCoordinates.ts');
  const {fieldInkCenter} = await import('/src/layout/fieldGeometry.ts');
  const shell = document.querySelector('.app-shell');
  const scale = cabinetBounds(shell).width / shell.offsetWidth;
  const r = e => cabinetBounds(e);
  const xy = e => {const b=r(e); return [(b.left+b.right)/2,(b.top+b.bottom)/2]};
  const within = (a,b,t=.5*scale) => a.left>=b.left-t && a.right<=b.right+t
    && a.top>=b.top-t && a.bottom<=b.bottom+t;
  const errors=[], print={}, zones={}, field=[];
  const check=(ok,msg)=>{if(!ok)errors.push(msg)};
  for(const z of document.querySelectorAll('.bet-zone')) {
    const id=z.dataset.bet, b=r(z), l=z.querySelector('.zone-label');
    zones[id]=[b.x,b.y,b.width,b.height];
    check(within(r(l),b),id+' label bounds');
    if(z.classList.contains('engraved-region')){
      const pair=z.querySelector('.engraved-pair'), total=z.querySelector('.engraved-total'),
        payout=z.querySelector('.payout-label');
      const dice=[...pair.querySelectorAll('.engraved-die')].map(d=>[r(d).width,r(d).height]);
      print[id]={dice,payout:getComputedStyle(payout).fontSize,
        total:getComputedStyle(total).display, clearance:Math.min(r(pair).top-b.top,b.bottom-r(payout).bottom)/scale};
      check((getComputedStyle(total).display==='none')===mobile,id+' numeral visibility');
      check(within(r(pair),b)&&within(r(payout),b),id+' dice/payout containment');
      check(r(payout).top>=r(pair).bottom-.5*scale,id+' dice/payout overlap');
      if(!mobile&&!z.closest('.hop-sevens'))check(within(r(total),b),id+' total containment');
      if(mobile)check(print[id].clearance>=.4,id+' inadequate print breathing room');
    }
  }
  if(mobile){
    for(const z of document.querySelectorAll('.prop-strip:has(.payout-label)')){
      const l=z.querySelector('.zone-label'), [name,payout]=l.children;
      const b=r(z), a=r(name), p=r(payout);
      check(getComputedStyle(l).flexDirection==='row',z.dataset.bet+' horizontal print');
      check(Math.abs(xy(l)[0]-(b.left+b.right)/2)<.5*scale &&
        Math.abs(xy(l)[1]-(b.top+b.bottom)/2)<.5*scale,z.dataset.bet+' group centered');
      check(Math.abs((a.top+a.bottom)-(p.top+p.bottom))<.5*scale &&
        a.right<=p.left && within(a,b)&&within(p,b),z.dataset.bet+' inline containment');
    }
    const hops=[...document.querySelectorAll('.hop-panel .engraved-region')];
    if(hops.length){
      const shared=hops.find(z=>!z.closest('.hop-sevens'));
      const pairStyle=getComputedStyle(shared.querySelector('.engraved-pair'));
      for(const z of hops){
        const pair=z.querySelector('.engraved-pair'), l=z.querySelector('.zone-label');
        check(getComputedStyle(pair).gap===pairStyle.gap &&
          getComputedStyle(l).display==='flex' && getComputedStyle(l).flexDirection==='column' &&
          getComputedStyle(l).gap===getComputedStyle(shared.querySelector('.zone-label')).gap,
          z.dataset.bet+' shared Hop print arrangement');
        if(z.closest('.hop-sevens'))check(Math.abs(xy(pair)[0]-xy(z)[0])<.5*scale,z.dataset.bet+' centered dice');
      }
    }
  }
  const title=document.querySelector('.field .zone-label>strong'), fieldZone=title.closest('.bet-zone');
  const entries=[...document.querySelector('.field-numbers').children];
  const fieldToken=fieldZone.querySelector('.wager-token');
  if(fieldToken){
    const chip=r(fieldToken);
    for(const n of fieldZone.querySelectorAll('.field-number')){
      const number=r(n);
      check(Math.min(chip.right,number.right)-Math.max(chip.left,number.left)<.5*scale ||
        Math.min(chip.bottom,number.bottom)-Math.max(chip.top,number.top)<.5*scale,'FIELD number/token overlap');
    }
  }
  const centers=entries.map(e=>xy(e.querySelector('.field-number')||e));
  for(let i=0;i<6;i++){
    check(Math.abs(centers[i][0]+centers[12-i][0]-2*centers[6][0])<=.75*scale,'FIELD horizontal mirror');
    check(Math.abs(centers[i][1]-centers[12-i][1])<=.75*scale,'FIELD vertical mirror');
  }
  check(Math.abs(centers[6][0]-xy(title)[0])<=.75*scale,'FIELD 9/title axis');
  for(const e of entries){
    check(within(r(e),r(fieldZone)),'FIELD entry containment');
    const text=e.querySelector('text'); if(!text)continue;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const c=canvas.getContext('2d'),style=getComputedStyle(text);
    c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;c.fontKerning='none';
    const ink=c.measureText(text.textContent);
    c.scale(2,2);c.fillText(text.textContent,24,80);
    const painted=fieldInkCenter(c.getImageData(0,0,256,256).data,256,256,2,24,80);
    const x=(painted?.x ?? (ink.actualBoundingBoxRight-ink.actualBoundingBoxLeft)/2)+(text.getComputedTextLength()-ink.width)/2;
    const y=painted?.y ?? (ink.actualBoundingBoxDescent-ink.actualBoundingBoxAscent)/2;
    const actual=new DOMPoint(x,y).matrixTransform(text.transform.baseVal.consolidate().matrix);
    const delta=Math.hypot(actual.x-50,actual.y-50)*r(text.ownerSVGElement).width/100;
    field.push([text.textContent,delta]);
    check(delta<.5,'FIELD glyph '+text.textContent+' center');
  }
  for(const z of document.querySelectorAll('.ats-group')){
    for(const e of z.querySelectorAll('.ats-title,.bonus-bone-wrap,.ats-numbers'))check(within(r(e),r(z)), 'ATS content containment');
  }
  const marquee=r(document.querySelector('.marquee'));
  const heading=r(document.querySelector('.ats-label')), groups=r(document.querySelector('.ats-groups'));
  check(Math.abs((heading.top-marquee.top)-(marquee.bottom-groups.bottom))<=.6*scale,'ATS band balance');
  check(document.documentElement.scrollHeight<=innerHeight+1 && document.documentElement.scrollWidth<=innerWidth+1,'document scroll');
  return {errors,zones,print,field,scale,headingGap:[(heading.top-marquee.top)/scale,(marquee.bottom-groups.bottom)/scale]};
}"""

# Baseline captures print dimensions before the intentionally removed numeral.
BASE_PRINT = """async () => {
  const {cabinetBounds} = await import('/src/layout/cabinetCoordinates.ts');
  return Object.fromEntries([...document.querySelectorAll('.engraved-region')].map(z=>[z.dataset.bet,{
    dice:[...z.querySelectorAll('.engraved-die')].map(e=>{const r=cabinetBounds(e);return [r.width,r.height]}),
    payout:getComputedStyle(z.querySelector('.payout-label')).fontSize
  }]));
}"""
PRINT_LAYOUT = """async () => {
  const {cabinetBounds} = await import('/src/layout/cabinetCoordinates.ts');
  return Object.fromEntries([...document.querySelectorAll('.prop-cell')].map(z=>[z.dataset.bet,
    [...z.querySelectorAll('.zone-label,.zone-label>*,.engraved-die')].map(e=>{
      const s=getComputedStyle(e),r=cabinetBounds(e);
      return {font:[s.fontFamily,s.fontSize,s.fontWeight,s.letterSpacing,s.lineHeight,s.color],
        box:[r.x,r.y,r.width,r.height]};
    })]));
}"""
MODAL = """() => {
 const d=document.querySelector('.pocket-dialog'), s=document.querySelector('.mobile-safe-area');
 const r=d.getBoundingClientRect(), i=getComputedStyle(s), v=visualViewport;
 const left=v.offsetLeft+parseFloat(i.left), top=v.offsetTop+parseFloat(i.top);
 const b={left,top,right:v.offsetLeft+v.width-parseFloat(i.right),
    bottom:v.offsetTop+v.height-parseFloat(i.bottom)};
 const m=new DOMMatrix(getComputedStyle(d).transform);
 return {w:r.width,h:r.height,scale:m.a,logicalWidth:d.offsetWidth,logicalHeight:d.offsetHeight,
  center:Math.max(Math.abs(r.left+r.right-b.left-b.right),Math.abs(r.top+r.bottom-b.top-b.bottom))/2,
  contained:r.left>=b.left-.5&&r.right<=b.right+.5&&r.top>=b.top-.5&&r.bottom<=b.bottom+.5};
}"""

def create_page(browser, name, url, width, height, mobile):
    options = {"viewport":{"width":width,"height":height},"reduced_motion":"reduce"}
    if mobile:
        options.update(user_agent=IPHONE, device_scale_factor=1)
        if name != "firefox":
            options.update(is_mobile=True, has_touch=True)
    p=browser.new_page(**options)
    if mobile: p.add_init_script(FALLBACK)
    p.goto(url)
    p.locator(".app-shell").wait_for()
    fund(p)
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(100)
    return p

def modal_check(p, name):
    p.get_by_role("button",name="My Pocket",exact=True).click()
    p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    a=p.evaluate(MODAL)
    p.wait_for_timeout(450)
    b=p.evaluate(MODAL)
    assert a["contained"] and b["contained"] and max(a["center"],b["center"])<1.5,(name,a,b)
    assert abs(a["w"]-b["w"])<.5,(name,a,b)
    assert abs(a["scale"]-b["scale"])<.001,(name,a,b)
    p.get_by_role("button",name="Close pocket").click()
    p.get_by_role("button",name="My Pocket",exact=True).click()
    p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    c=p.evaluate(MODAL)
    assert abs(c["w"]-b["w"])<.5,(name,b,c)
    p.get_by_role("button",name="Close pocket").click()
    return round(b["w"],2)

def fresh_open_rotation(browser,name):
    # First ever opening, then rotate while the native modal remains open.
    options={"viewport":{"width":440,"height":956},"user_agent":IPHONE,
             "device_scale_factor":1,"reduced_motion":"reduce"}
    if name!="firefox":options.update(is_mobile=True,has_touch=True)
    p=browser.new_page(**options)
    p.add_init_script(FALLBACK)
    p.goto(URL)
    p.get_by_role("button",name="My Pocket",exact=True).click()
    def measured():
        p.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        a=p.evaluate(MODAL)
        p.wait_for_timeout(300)
        b=p.evaluate(MODAL)
        assert a["contained"] and b["contained"] and max(a["center"],b["center"])<.5,(name,a,b)
        assert abs(a["w"]-b["w"])<.5,(name,a,b)
        return b["w"]
    first=measured()
    assert abs(first-424)<.5,(name,first)
    p.set_viewport_size({"width":832,"height":360})
    landscape=measured()
    p.set_viewport_size({"width":440,"height":956})
    last=measured()
    assert abs(first-last)<.5,(name,first,last)
    if name=="chromium":
        # Change actual browser scale (rather than merely replacing API getters).
        cdp=p.context.new_cdp_session(p)
        cdp.send("Emulation.setPageScaleFactor",{"pageScaleFactor":1.25})
        zoomed=measured()
        assert abs(zoomed-336)<.5,(name,zoomed)
        cdp.send("Emulation.setPageScaleFactor",{"pageScaleFactor":1})
        assert abs(measured()-first)<.5
    p.get_by_role("button",name="Close pocket").click()
    print(f"PASS {name} fresh open and continuous rotation {first:.2f}/{landscape:.2f}/{last:.2f}px",flush=True)
    p.close()


def run(browser,name):
    for width,height,mobile in [(1440,900,False),(800,600,False),(956,440,True),(440,956,True),(844,390,True),(390,844,True)]:
        p=create_page(browser,name,URL,width,height,mobile)
        base=create_page(browser,name,BASELINE,width,height,mobile) if BASELINE else None
        ids=set()
        for tab in TABS:
            p.get_by_role("tab",name=tab).click()
            result=p.evaluate(AUDIT,mobile)
            assert not result["errors"],(name,width,height,tab,result["errors"])
            ids.update(result["zones"])
            now=p.evaluate(CAPTURE)
            assert len(now["anchors"])==83 and not now["scroll"]
            if base:
                base.get_by_role("tab",name=tab).click()
                old=base.evaluate(CAPTURE)
                assert abs(now["diameter"]-old["diameter"])<.1
                for id, anchor in now["anchors"].items():
                    for kind in ("stake","profit"):
                        assert distance(anchor[kind],old["anchors"][id][kind])<.35,(name,width,height,id,kind,anchor,old["anchors"][id])
                for id, rect in now["regions"].items():
                    assert all(abs(a-b)<.35 for a,b in zip(rect,old["regions"][id])),(id,rect,old["regions"][id])
                current_print,old_print=p.evaluate(PRINT_LAYOUT),base.evaluate(PRINT_LAYOUT)
                for id, marks in current_print.items():
                    assert [x["font"] for x in marks]==[x["font"] for x in old_print[id]],(id,marks,old_print[id])
                    if not mobile:
                        assert all(abs(a-b)<.35 for x,y in zip(marks,old_print[id]) for a,b in zip(x["box"],y["box"])),(id,marks,old_print[id])
                print_before=base.evaluate(BASE_PRINT)
                for id, marks in result["print"].items():
                    assert marks["payout"]==print_before[id]["payout"],(id,marks)
                    assert all(abs(a-b)<.1 for pair,previous in zip(marks["dice"],print_before[id]["dice"]) for a,b in zip(pair,previous)),(id,marks,print_before[id])
            # Real wager placements on both tab families (including split Hop 7).
            for id in (("hard-6","horn-12","field","bonus-small","any-seven","any-craps") if tab==TABS[0] else ("hop-1-6","hop-2-5","hop-3-4","hop-3-3")):
                click(p,id)
                assert p.locator(f'[data-bet="{id}"] .wager-token').count()==1,(name,id)
            occupied=p.evaluate(AUDIT,mobile)
            assert not occupied["errors"],(name,width,height,tab,occupied["errors"])
            while p.locator(".clear").is_enabled():
                p.locator(".clear").click()
        assert len(ids)==83,(name,ids)
        modal_width=modal_check(p,name) if mobile else None
        print(f"PASS {name} {width}x{height}: 83 targets; unchanged anchors and print sizes; FIELD/ATS containment; Pocket width={modal_width}",flush=True)
        p.close()
        if base:base.close()
    # Same session across unequal orientation bounds, then back to the original.
    p=create_page(browser,name,URL,440,956,True)
    first=modal_check(p,name)
    p.set_viewport_size({"width":832,"height":360})
    p.wait_for_timeout(300)
    landscape=modal_check(p,name)
    p.set_viewport_size({"width":440,"height":956})
    p.wait_for_timeout(300)
    last=modal_check(p,name)
    assert abs(first-last)<.5,(name,first,last)
    print(f"PASS {name} Pocket portrait/landscape/portrait {first}/{landscape}/{last}px",flush=True)
    # A conflicting same-orientation stable probe must not control Pocket.
    p.evaluate("document.querySelector('.mobile-stable-area').style.width='320px'")
    p.wait_for_timeout(150)
    conflict=modal_check(p,name)
    assert abs(conflict-first)<.5,(name,first,conflict)
    p.evaluate("document.querySelector('.mobile-stable-area').style.removeProperty('width')")
    p.evaluate("""() => {
      const e=document.querySelector('.mobile-experience');
      for(const [side,value] of Object.entries({left:12,right:4,top:22,bottom:8}))
        e.style.setProperty('--mobile-safe-'+side,value+'px');
      const v=window.testVisualViewport=visualViewport;
      for(const [key,value] of Object.entries({width:350,height:740,offsetLeft:20,offsetTop:40,scale:1.25}))
        Object.defineProperty(v,key,{configurable:true,get:()=>value});
      v.dispatchEvent(new Event('resize'));
    }""")
    p.wait_for_timeout(150)
    # Non-unit visual scale and asymmetric offsets exercise the alternate viewport source.
    p.get_by_role("button",name="My Pocket",exact=True).click()
    p.wait_for_timeout(150)
    actual=p.evaluate(MODAL)
    assert actual["contained"] and actual["center"]<.5 and abs(actual["w"]-318)<.5,(name,actual)
    print(f"PASS {name} conflicting stable width {conflict}px; offset/zoom Pocket {actual['w']:.2f}px",flush=True)
    p.close()
    fresh_open_rotation(browser,name)

if __name__=="__main__":
    with sync_playwright() as pw:
        for name in os.getenv("BROWSER_ENGINES","chromium,firefox,webkit").split(","):
            exe=os.getenv(name.upper()+"_EXECUTABLE")
            browser=getattr(pw,name).launch(**({"executable_path":exe} if exe else {}))
            try:run(browser,name)
            finally:browser.close()
