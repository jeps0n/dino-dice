"""Optional local browser smoke/geometry checks (no changes to the game runtime).

Run npm run build && npm run preview first. Install Python Playwright separately:
    python -m pip install playwright
    python -m playwright install chromium
    python scripts/validate_browser.py
Set DINO_DICE_URL or CHROMIUM_EXECUTABLE if using a different local preview/browser.
"""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_URL", "http://localhost:4173/")
VIEWPORTS = [(1920, 1149), (1920, 928), (1440, 900), (1366, 768), (1280, 720),
             (1100, 768), (1024, 768), (800, 600), (844, 390), (390, 844), (350, 740), (320, 480)]

# Report complete component centerlines in unscaled cabinet coordinates.
READOUT_ALIGNMENT = r"""() => {
  const $ = s => document.querySelector(s);
  const shell = $('.app-shell'), bounds = shell.getBoundingClientRect();
  const rotated = !!shell.closest('.mobile-cabinet') && matchMedia('(orientation: portrait)').matches;
  const scale = (rotated ? bounds.height : bounds.width) / parseFloat(getComputedStyle(shell).width);
  const rect = e => {
    const r = e.getBoundingClientRect();
    const y = (rotated ? r.left-bounds.left : r.top-bounds.top)/scale;
    const h = (rotated ? r.width : r.height)/scale;
    const x = (rotated ? bounds.bottom-r.bottom : r.left-bounds.left)/scale;
    const w = (rotated ? r.height : r.width)/scale;
    return {x,y,w,h};
  };
  const near = (a,b) => Math.abs(a-b) <= .5;
  const errors = [], groups = {}, gap = {}, sections = {};
  const check = (ok,msg) => {if (!ok) errors.push(msg);};
  const cy = r => r.y+r.h/2;
  for (const [section,selectors] of [
    ['.shell-header',['.brand h1','.win-display','.game-tokens','.pocket-all']],
    ['.control-deck',['.working-control','.total-wager','.last-bet','.last-win','.table-limit-summary','.chip-picker','.clear','.roll']]
  ]) {
    let area=rect($(section));
    if (section === '.shell-header') {
      const machine=rect($('.machine')), upper=rect($('.upper-deck'));
      const top=machine.y+parseFloat(getComputedStyle($('.machine')).borderTopWidth);
      const full={x:area.x,y:top,w:area.w,h:upper.y-top};
      check(near(area.y,full.y)&&near(area.h,full.h),'Header does not occupy the full cabinet band');
      area=full;
    }
    sections[section]=area;
    for (const selector of selectors) {
      const e=$(selector); if (!e && selector === '.table-limit-summary') continue;
      const r=rect(e), error=cy(r)-cy(area);
      const top=r.y-area.y, bottom=area.y+area.h-r.y-r.h;
      groups[selector]={...r, error, top, bottom};
      check(near(error,0),selector+' group is not centered: '+error);
      check(top>=-.5 && bottom>=-.5,selector+' extends beyond its section');
    }
  }
  const meters = [];
  for (const selector of ['.game-tokens','.total-wager','.working-control','.last-bet','.last-win']) {
    const e=$(selector), label=e.querySelector('.control-label'), control=e.lastElementChild;
    const a=rect(label), b=rect(control), group=rect(e);
    gap[selector]=b.y-a.y-a.h;
    check(near(a.y,group.y) && near(b.y+b.h,group.y+group.h),selector+' group has unbalanced internal space');
    check(near(a.x+a.w/2,group.x+group.w/2),selector+' label is not horizontally centered');
    check(near(b.x+b.w/2,group.x+group.w/2),selector+' control is not horizontally centered');
    const isMetric=selector==='.last-bet'||selector==='.last-win';
    check(near(gap[selector],isMetric?0:5),selector+' incorrect label spacing: '+gap[selector]);
    if (selector==='.game-tokens'||selector==='.total-wager') {
      const style=getComputedStyle(label), valueStyle=getComputedStyle(control);
      meters.push({width:b.w,height:b.h,groupHeight:group.h,labelHeight:a.h,
        labelFont:style.fontSize,labelWeight:style.fontWeight,labelTracking:style.letterSpacing,
        valueFont:valueStyle.fontSize,valueWeight:valueStyle.fontWeight,valueLineHeight:valueStyle.lineHeight});
      check(near(b.w,142)&&near(b.h,28),selector+' meter dimensions');
    }
  }
  for(const key of Object.keys(meters[0])) {
    const a=meters[0][key],b=meters[1][key];
    check(typeof a==='number'?near(a,b):a===b,'Meter equivalence: '+key);
  }
  check(near(cy(rect($('.brand .dino-egg'))),cy(rect($('.brand h1')))),'Egg/title axes differ');
  check(parseFloat(getComputedStyle($('.control-deck')).paddingTop)===5 &&
        parseFloat(getComputedStyle($('.control-deck')).paddingBottom)===5,'Deck padding');
  return {errors,sections,groups,gap,meters};
}"""

TOKEN_FACE_GEOMETRY = r"""() => {
  const errors = [];
  const near = (a,b) => Math.abs(a-b) <= .5;
  const check = (ok,msg) => { if (!ok) errors.push(msg); };
  for (const token of document.querySelectorAll('.wager-token,.payment-chip')) {
    const face = token.querySelector('.wager-chip-face');
    if (!face) { errors.push('Missing circular token face'); continue; }
    const a = token.getBoundingClientRect(), b = face.getBoundingClientRect();
    for (const key of ['x','y','width','height'])
      check(near(a[key],b[key]),'Chip face bounds: '+key);
    const width = parseFloat(getComputedStyle(face).width);
    const height = parseFloat(getComputedStyle(face).height);
    const scale = parseFloat(getComputedStyle(face).getPropertyValue('--token-art-scale')) || 1;
    const profit = token.matches('.payment-chip:not(.payment-stake)');
    const center = face.querySelector('.wager-chip-center'), rim = face.querySelector('.wager-chip-perimeter');
    const c = center.getBBox(), r = rim.getBBox();
    const clip = getComputedStyle(face.querySelector('.wager-chip-marks')).clipPath;
    const clipMatch = clip.match(/circle\(calc\(50% - ([\d.]+)px\)\)/);
    check(near(width,height),'Chip face is not square');
    check(near(c.width,c.height) && near(c.width,Math.max(0,width-(profit?4:8)*scale)),'Gold center diameter');
    check(near(c.x+c.width/2,width/2) && near(c.y+c.height/2,height/2),'Gold center position');
    check(near(r.width,r.height) && near(r.width,width),'Perimeter outside disc');
    check(near(r.x+r.width/2,width/2) && near(r.y+r.height/2,height/2),'Perimeter center');
    check(clipMatch && near(Number(clipMatch[1]),scale * (profit ? 1 : parseFloat(getComputedStyle(face).getPropertyValue('--wager-chip-outline-width')))) && getComputedStyle(rim).fill===(profit?'rgb(89, 77, 112)':'rgb(229, 201, 141)'),'Semantic perimeter and mark clipping');
    check(getComputedStyle(center).fill===(profit?'rgb(229, 201, 141)':'rgb(194, 156, 87)'),'Gold center color');
    const marks=[...face.querySelectorAll('path')].map(e=>getComputedStyle(e).fill);
    check(marks.length===12 && marks.every((color,i)=>color===(profit?'rgb(89, 77, 112)':['rgb(229, 201, 141)','rgb(89, 77, 112)','rgb(107, 73, 50)'][i%3])),'Chip mark palette');
  }
  check(!document.querySelector('.chip .wager-chip-face'),'Unrelated chip artwork changed');
  return errors;
}"""

GEOMETRY = """() => {
  const rect = e => e.getBoundingClientRect();
  const size = e => getComputedStyle(e).fontSize;
  const weight = e => getComputedStyle(e).fontWeight;
  const $ = s => document.querySelector(s);
  const errors = [];
  const contained = (outer, inner) =>
    inner.left >= outer.left - 1 && inner.right <= outer.right + 1 &&
    inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
  const overlaps = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  if (size($('.field-number')) !== size($('.big-number strong')) ||
      weight($('.field-number')) !== weight($('.big-number strong')))
    errors.push('FIELD / BIG numeral typography mismatch');
  if (size($('.field .zone-label > strong')) !== size($('.come .zone-label')) ||
      weight($('.field .zone-label > strong')) !== weight($('.come .zone-label')))
    errors.push('FIELD / COME title typography mismatch');
  if (!contained(rect($('.field')), rect($('.field .zone-label'))))
    errors.push('FIELD label outside its region');
  const view = {left:0, top:0, right:innerWidth, bottom:innerHeight};
  for (const selector of ['.app-shell','.machine','.surface','.table-main','.propositions',
                           '.upper-deck','.control-deck','.outer-header','.win-display']) {
    const element = $(selector);
    if (!contained(view, rect(element))) errors.push(selector + ': outside viewport');
  }
  for (const element of [document.documentElement, document.body]) {
    if (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)
      errors.push(element.className + ': scrollable overflow');
  }
  for (const element of [$('.surface'),$('.table-main')]) {
    const style = getComputedStyle(element);
    if (['auto','scroll'].includes(style.overflowX) || ['auto','scroll'].includes(style.overflowY))
      errors.push(element.className + ': scroll container');
  }
  for (const group of document.querySelectorAll('.hardways-grid .prop-cell,.prop-strip,.horn-center,.big-number')) {
    const region = rect(group), label = rect(group.querySelector('.zone-label'));
    if (Math.abs((region.top+region.bottom-label.top-label.bottom)/2) > 1)
      errors.push(group.dataset.bet + ': static label no longer vertically centered');
  }
  for (const zone of document.querySelectorAll('.bet-zone')) {
    if (!contained(view, rect(zone))) errors.push(zone.dataset.bet + ': outside viewport');
  }
  for (const group of document.querySelectorAll('.ats-group')) {
    const title=group.querySelector('.ats-title'), name=title.querySelector('strong'), payout=title.querySelector('.payout-label');
    const disc=group.querySelector('.bonus-disc');
    if (size(name)!==size(payout) || Math.abs((rect(title).left+rect(title).right-rect(disc).left-rect(disc).right)/2)>1)
      errors.push('Bonus title/payout typography or axis mismatch');
    if (!contained(rect(group),rect(title))) errors.push('Bonus title clips');
  }
  const diceTray = rect($('.dice-tray'));
  const dicePair = rect($('.dice-pair'));
  const announcement = rect($('.roll-announcement'));
  const rollTotal = rect($('.roll-result'));
  if (!contained(diceTray, dicePair) || !contained(diceTray, announcement) ||
      !contained(diceTray, rollTotal) || overlaps(dicePair, announcement))
    errors.push('Dice arena content clips or overlaps');
  if ($('.brand h1').textContent.trim() !== 'Dino Dice')
    errors.push('Brand title differs');
  const meters = [...document.querySelectorAll('.balance strong')];
  if (meters.length !== 2 || Math.abs(rect(meters[0]).width-rect(meters[1]).width)>.5 ||
      Math.abs(rect(meters[0]).height-rect(meters[1]).height)>.5)
    errors.push('Meter dimensions differ');
  for (const display of document.querySelectorAll('.recessed-display')) {
    const label = display.querySelector('.readout-ink, .table-message');
    if (label && !contained(rect(display), rect(label))) errors.push('Readout clips');
  }
  const metricGroup = rect($('.previous-roll-metrics'));
  for (const e of document.querySelectorAll('.previous-roll-metric')) {
    if (!contained(metricGroup, rect(e)) || !contained(rect(e), rect(e.querySelector('.control-label'))) ||
        !contained(rect(e), rect(e.querySelector('.readout-ink')))) errors.push('Previous roll metric clips');
  }
  if (overlaps(metricGroup, rect($('.total-wager'))) || overlaps(metricGroup, rect($('.chip-picker'))))
    errors.push('Previous roll metrics crowd existing controls');
  if (overlaps(rect($('.balance-deck')),rect($('.chip-picker'))))
    errors.push('Meter crowds denomination controls');
  const mobilePrint = !!document.querySelector('.mobile-cabinet');
  const engravings = [...document.querySelectorAll(mobilePrint ? '.surface .engraved-die' :
    '.surface .engraved-die:not(.hop-sevens .engraved-die)')];
  if (new Set(engravings.map(e => rect(e).width.toFixed(2))).size !== 1)
    errors.push('Printed dice sizes differ');
  const gaps = [...document.querySelectorAll(mobilePrint ? '.surface .engraved-pair' :
    '.surface .engraved-pair:not(.hop-sevens .engraved-pair)')].map(e => getComputedStyle(e).gap);
  if (new Set(gaps).size !== 1) errors.push('Printed dice gaps differ');
  for (const e of document.querySelectorAll('.prop-cell .engraved-pair')) {
    const zone = e.closest('.bet-zone'), total = e.nextElementSibling;
    const number = total && getComputedStyle(total).display !== 'none' ? total : null;
    if (!mobilePrint && zone.closest('.hop-sevens')) {
      const token = zone.querySelector('.wager-token');
      for (const mark of [...e.children, zone.querySelector('.payout-label')]) {
        if (!contained(rect(zone),rect(mark)) || (token && overlaps(rect(mark),rect(token))))
          errors.push(zone.dataset.bet + ': seven print clips or touches token');
      }
      continue;
    }
    const payout = zone.querySelector('.payout-label');
    if (payout && (!contained(rect(zone), rect(payout)) || rect(payout).top < rect(e).bottom - .5))
      errors.push(zone.dataset.bet + ': payout print clips or crowds dice');
    if (number && (rect(number).top <= rect(e).bottom || !contained(rect(zone), rect(number))))
      errors.push(zone.dataset.bet + ': stacked printed dice clearance');
    const token = zone.querySelector('.wager-token');
    if (token && !(mobilePrint && zone.closest('.hop-sevens')) && (overlaps(rect(token),rect(e)) || (number && overlaps(rect(token),rect(number)))))
      errors.push(zone.dataset.bet + ': token overlaps print');
  }
  for (const zone of document.querySelectorAll('.prop-cell')) {
    const label = zone.querySelector('.zone-label'), token = zone.querySelector('.wager-token');
    const z = rect(zone), l = rect(label);
    if (zone.matches('.prop-strip,.horn-center') && Math.abs((z.left+z.right-l.left-l.right)/2)>1)
      errors.push(zone.dataset.bet + ': label not centered');
    if (zone.dataset.bet === 'horn' && token && Math.abs((l.left+l.right-rect(token).left-rect(token).right)/2)>1)
      errors.push('HORN token not centered on label');
    if (!contained(z,l)) errors.push(zone.dataset.bet + ': label crosses wager boundary');
    if (token && zone.dataset.bet !== "horn" && !zone.closest(".hop-sevens") &&
        !(mobilePrint && zone.matches('.prop-strip:has(.payout-label)')) && overlaps(rect(token),l)) errors.push(zone.dataset.bet + ': token overlaps payout or name');
    const hit = (x,y) => document.elementFromPoint(x,y)?.closest('.bet-zone') === zone;
    if (!document.querySelector('.attract-screen')) {
      if (!hit((l.left+l.right)/2,(l.top+l.bottom)/2))
        errors.push(zone.dataset.bet + ': label not in its own hit region');
      if (token) {
        const t = rect(token), cx=(t.left+t.right)/2, cy=(t.top+t.bottom)/2;
        if (![[cx,cy],[t.left+.2,cy],[t.right-.2,cy],[cx,t.top+.2],[cx,t.bottom-.2]].every(([x,y]) => hit(x,y)))
          errors.push(zone.dataset.bet + ': token crosses a hit region');
      }
    }
  }
  for (const zone of document.querySelectorAll('.bet-zone')) {
    const label = zone.querySelector('.zone-label');
    const expected = zone.dataset.labelMuted === 'true' ? .32 : 1;
    if (Math.abs(Number(getComputedStyle(label).opacity)-expected)>.001)
      errors.push(zone.dataset.bet + ': inconsistent eligibility opacity (' + getComputedStyle(label).opacity + ' vs ' + expected + ')');
  }
  const tokens = [...document.querySelectorAll('.wager-token')];
  for (const token of tokens) {
    if (!contained(view, rect(token))) errors.push('Token outside viewport');
    if (!contained(rect(token.closest('.bet-zone')), rect(token)))
      errors.push(token.closest('.bet-zone').dataset.bet + ': token crosses wager boundary');
    const zone = token.closest('.bet-zone');
    if (!zone.classList.contains('bonus-disc')) {
      const z = rect(zone), t = rect(token), scale = z.width / zone.offsetWidth;
      const style = getComputedStyle(zone);
      const border = parseFloat(style.borderLeftWidth) * scale;
      const requiredX = Math.min(3 * scale + border, (z.width-t.width)/2);
      const requiredY = Math.min(3 * scale + border, (z.height-t.height)/2);
      if (Math.min(t.left-z.left,z.right-t.right) < requiredX-.75 ||
          Math.min(t.top-z.top,z.bottom-t.bottom) < requiredY-.75)
        errors.push(zone.dataset.bet + ': insufficient token clearance');
    }
    if (Math.abs(rect(token).width - rect(tokens[0]).width) > .25 ||
        Math.abs(rect(token).height - rect(tokens[0]).height) > .25)
      errors.push('Wager token sizes differ');
  }
  errors.push(...(""" + READOUT_ALIGNMENT + """)().errors);
  if (size($('.working-readout')) !== size($('.total-wager .control-label')))
    errors.push('Working status / total wager label size mismatch');
  for (const row of document.querySelectorAll('.number-column .bet-zone')) {
    const label = rect(row.querySelector('.zone-label'));
    const region = rect(row);
    if (Math.abs(label.left-region.left) > 6 || Math.abs(label.top-region.top) > 5)
      errors.push(row.dataset.bet + ': not top-left aligned');
  }
  for (const column of document.querySelectorAll('.number-column')) {
    const rows = [...column.querySelectorAll('.travel-row')];
    const offsets = rows.map(row => [...row.querySelectorAll('.bet-zone')].map(zone => {
      const r=rect(zone), l=rect(zone.querySelector('.zone-label'));
      return [l.left-r.left,l.top-r.top];
    }));
    for (let i=0;i<2;i++) {
      if (Math.abs(offsets[0][i][0]-offsets[1][i][0])>.25 ||
          Math.abs(offsets[0][i][1]-offsets[1][i][1])>.25)
        errors.push('Paired travel label anchors differ');
    }
  }
  const q = rect($('.wager-limit-toggle')), sr = rect($('.surface')), dcFrame = rect($('.dont-come-column'));
  const off = rect($('[data-puck-anchor="off"]')), reset = $('.reset-point');
  const scale = rect($('.app-shell')).width / parseFloat(getComputedStyle($('.app-shell')).width);
  const st = getComputedStyle($('.surface'));
  const left = Math.max(off.right, reset ? rect(reset).right : off.right);
  const right = sr.right - parseFloat(st.borderRightWidth) * scale;
  const top = sr.top + parseFloat(st.borderTopWidth) * scale;
  const bottom = dcFrame.top;
  if (Math.abs((q.left + q.right - left - right) / (2 * scale)) > .5 ||
      Math.abs((q.top + q.bottom - top - bottom) / (2 * scale)) > .5)
    errors.push('Limit circle is not centered in physical clearance');
  if (Math.abs(q.width / scale - 24) > .5 || Math.abs(q.height / scale - 24) > .5)
    errors.push('Limit circle diameter changed');
  for (const column of document.querySelectorAll('.number-column')) {
    const cr = rect(column), lay = rect(column.querySelector('.lay')), pb = rect(column.querySelector('.place-buy'));
    if (Math.abs((lay.top-cr.top) - (cr.bottom-pb.bottom)) / scale > .5)
      errors.push('Number collection upper/lower felt gutters differ');
    if (Math.abs(lay.height-pb.height) / scale > .5)
      errors.push('Mirrored number tracks differ');
  }
  const centerX = element => { const r=rect(element); return (r.left+r.right)/2; };
  const titles = [
    $('.field .zone-label > strong'),
    $('.field-entry:nth-child(7) .field-number'),
    $('.come .zone-label'),
    $('[data-bet="dont-pass"] .primary-wager-title'),
    $('[data-bet="pass"] .zone-label')
  ].map(centerX);
  if (Math.max(...titles)-Math.min(...titles)>1) errors.push('FIELD and line title axes differ');
  const lineTokens = ['field', 'dont-pass', 'pass', 'come'].map(
    id => $(`[data-bet="${id}"] .wager-token`)
  ).filter(Boolean).map(centerX);
  if (lineTokens.length > 1 && Math.max(...lineTokens)-Math.min(...lineTokens)>1)
    errors.push('FIELD and line token axes differ');
  const fieldToken = $('.field .wager-token');
  if (fieldToken && document.querySelectorAll('.field-number').length &&
      [...document.querySelectorAll('.field-number')].some(n => overlaps(rect(n), rect(fieldToken))))
    errors.push('FIELD token overlaps a number');
  const bonusHeading = parseFloat(size($('.ats-label')));
  if (bonusHeading >= parseFloat(size($('.brand h1'))) ||
       ($('.prop-heading') && bonusHeading <= parseFloat(size($('.prop-heading')))))
    errors.push('Bonus heading hierarchy differs');
  for (const column of document.querySelectorAll('.number-column')) {
    for (const row of column.querySelectorAll('.travel-row')) {
      const pair = [...row.querySelectorAll('.bet-zone')].map(e => getComputedStyle(e).backgroundColor);
      if (new Set(pair).size !== 1) errors.push('Travel pair colors differ');
    }
  }
  const progress = [...document.querySelectorAll('.ats-group')];
  if (Math.max(...progress.map(e=>rect(e).width))-Math.min(...progress.map(e=>rect(e).width))>1)
    errors.push('Bonus groups differ in width');
  for (const group of progress) {
    if (!contained(rect(group), rect(group.querySelector('.ats-numbers'))))
      errors.push('Bonus progress exceeds group');
  }
  const frames = [...document.querySelectorAll('.collection-frame')];
  if (frames.length !== ($('.hop-panel') ? 13 : 14)) errors.push('Unexpected structural collection count: ' + frames.length);
  const signature = el => {
    const style=getComputedStyle(el);
    return [style.borderTopWidth,style.borderTopColor,style.borderRadius,style.paddingTop,style.paddingLeft].join('|');
  };
  if (new Set(frames.map(signature)).size !== 1) errors.push('Structural perimeters differ');
  for (const frame of frames) {
    const style=getComputedStyle(frame), outer=rect(frame);
    const scale=outer.width/frame.offsetWidth;
    const inset=(parseFloat(style.borderLeftWidth)+parseFloat(style.paddingLeft))*scale;
    const children=[...frame.children].filter(e=>!e.matches('.puck, .puck-anchor, .reset-point') && getComputedStyle(e).display !== 'none');
    const minLeft=Math.min(...children.map(e=>rect(e).left));
    const maxRight=Math.max(...children.map(e=>rect(e).right));
    if (Math.abs(minLeft-outer.left-inset)>1 || Math.abs(outer.right-maxRight-inset)>1)
      errors.push('Inconsistent felt gutter in '+frame.className);
  }
  if (getComputedStyle($('.brand')).userSelect !== 'none') errors.push('Native selection enabled');
  if (document.querySelectorAll('.chip-picker .chip').length!==4) errors.push('Missing denomination');
  const pass = rect($('[data-bet="pass"]')), dp = rect($('[data-bet="dont-pass"]'));
  if (Math.abs(pass.width-dp.width)>1 || Math.abs(pass.height-dp.height)>1)
    errors.push('Pass / Don’t Pass not equal');
  const come = rect($('[data-bet="come"]')), dc = rect($('[data-bet="dont-come"]'));
  if (Math.abs(come.width*come.height-dc.width*dc.height)/(come.width*come.height) > .025)
    errors.push('Come / Don’t Come area mismatch');
  if (overlaps(come, dc)) errors.push('Don’t Come overlaps Come');
  const fieldItems = [...document.querySelector('.field-numbers').children];
  const centers = fieldItems.map(e => {
    const r = rect(e.classList.contains('field-entry') ? e.querySelector('.field-number') : e);
    return [(r.left+r.right)/2, (r.top+r.bottom)/2];
  });
  for (let i = 0; i < 6; i++) {
    if (Math.abs(centers[i][0]+centers[12-i][0]-2*centers[6][0]) > 1 ||
        Math.abs(centers[i][1]-centers[12-i][1]) > 1)
      errors.push('FIELD arch asymmetry');
  }
  for (const text of document.querySelectorAll('.field-glyph text')) {
    const matrix = text.transform.baseVal.consolidate().matrix, svg = text.ownerSVGElement;
    const canvas = document.createElement('canvas').getContext('2d');
    const style=getComputedStyle(text);
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    canvas.fontKerning = 'none';
    const ink=canvas.measureText(text.textContent);
    const center = new DOMPoint((ink.actualBoundingBoxRight-ink.actualBoundingBoxLeft+text.getComputedTextLength()-ink.width)/2,
                                (ink.actualBoundingBoxDescent-ink.actualBoundingBoxAscent)/2).matrixTransform(matrix);
    if (Math.hypot(center.x-50,center.y-50) * rect(svg).width / 100 > 1)
      errors.push('FIELD glyph not centered');
  }
  const circles = [...document.querySelectorAll('.field-entry.premium .field-number')].map(rect);
  if (circles.length !== 2 || Math.abs(circles[0].width-circles[1].width)>1 ||
      Math.abs(circles[0].height-circles[1].height)>1 ||
      Math.abs(circles[0].width-circles[0].height)>1) errors.push('FIELD circles differ');
  for (const entry of document.querySelectorAll('.field-entry.premium')) {
    if (overlaps(rect(entry.querySelector('.field-number')),rect(entry.querySelector('small'))))
      errors.push('FIELD payout label crowds circle');
  }
  for (const row of document.querySelectorAll('.travel-row')) {
    const [odds, contract] = [...row.querySelectorAll('.zone-label')].map(rect);
    if (Math.abs(odds.top-contract.top)>1) errors.push('Travel label alignment mismatch');
  }
  for (const zone of document.querySelectorAll('.bet-zone.occupied')) {
    const token = zone.querySelector('.wager-token');
    const badge = zone.querySelector('.token-off');
    if (!contained(rect(zone), rect(token.querySelector(".token-value"))))
      errors.push(zone.dataset.bet + ": token amount outside region");
    if (badge && overlaps(rect(badge), rect(token.querySelector('.token-value'))))
      errors.push(zone.dataset.bet + ': OFF covers amount');
  }
  errors.push(...(""" + TOKEN_FACE_GEOMETRY + """)());
  return errors;
}"""

def fit(page, width, height):
    """Wait for the actual fitted dimensions, then for dependent geometry."""
    page.set_viewport_size({"width": width, "height": height})
    page.wait_for_function("""() => {
      const w=Math.min(1580,innerWidth*(innerWidth<1100?.94:.88));
      const h=Math.min(1013,innerHeight-32);
      const s=Math.min(1,w/1100,h/730);
      const r=document.querySelector('.app-shell').getBoundingClientRect();
      return Math.abs(r.width-Math.min(w,1580*s))<.5 && Math.abs(r.height-Math.min(h,1013*s))<.5;
    }""")
    page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")

def dismiss_odds(page):
    """Dismiss optional odds offers before manual wager placement."""
    for _ in range(4):
        if not page.locator(".odds-dialog[open]").count():
            break
        page.locator(".odds-dialog .no-odds").click()


def click(page, bet):
    dismiss_odds(page)
    page.locator(f'[data-bet="{bet}"]').click()

def fund(page):
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()


def run_dense(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.goto(URL)
    fund(page)
    # Legal occupied board through real controls, not serialized test state.
    page.get_by_role("button", name="Select 5 token denomination").click()
    click(page, "horn")
    page.get_by_role("button", name="Select 1 token denomination").click()
    for bet in ("pass", "field", "big-6", "big-8", "bonus-small", "bonus-all", "bonus-tall",
                "c-and-e", "any-seven", "any-craps", "horn-2", "horn-3", "horn-11", "horn-12",
                "hard-4", "hard-6", "hard-8", "hard-10"):
        click(page, bet)
    for point in (4, 5, 6, 8, 9, 10):
        for prefix in (("lay",) if point in (5, 6, 9) else ("place", "buy")):
            click(page, f"{prefix}-{point}")
    assert page.locator(".token-off").count() >= 6
    assert page.locator(".prop-cell.occupied").count() == 12
    assert page.locator(".hardways-grid .prop-cell").evaluate_all("(nodes) => nodes.map(n => n.dataset.bet)") == ["hard-6","hard-10","hard-8","hard-4"]
    before = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet,e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
    page.get_by_role("button", name="Turn on bets", exact=True).click()
    after = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet,e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    assert before == after, "Dense board changed geometry on toggle"
    assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
    page.close()
    print(f"PASS dense OFF board {width}x{height}", flush=True)

def run(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height},
                            reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.locator(".attract-screen").wait_for()
    assert page.locator(".machine-content").get_attribute("inert") is not None
    page.get_by_role("button", name="My Pocket", exact=True).click()
    assert page.locator('.pocket-dialog').evaluate("""e => {
        const r=e.getBoundingClientRect(); return r.left>=-1 && r.top>=-1 &&
        r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
    }"""), "Pocket dialog outside viewport"
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    page.wait_for_timeout(150)
    click(page, "pass")
    click(page, "place-4")
    click(page, "buy-5")
    assert page.locator(".total-wager strong").inner_text() == "1.00"
    assert page.locator(".roll").is_disabled()
    assert page.locator(".win-display").inner_text() == "Rolling requires at least 3 tokens in working bets."
    assert page.locator(".total-wager small").count() == 0
    page.get_by_role("button", name="Turn on bets", exact=True).click()
    assert page.locator(".roll").is_enabled()
    assert page.locator(".total-wager strong").inner_text() == "3.00"
    assert page.locator(".win-display").inner_text() == ""
    page.get_by_role("button", name="Clear Last Bet").click()
    page.get_by_role("button", name="Clear All Bets").click()
    # Limit information must not change the wager grid; the toggle stays clear of the puck.
    toggle = page.get_by_role("button", name="Show wager limits")
    before_limits = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet,e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    toggle.click()
    assert toggle.get_attribute("aria-pressed") == "true"
    assert page.locator('[data-bet="field"] .wager-limits').inner_text().split() == ["1", "200", "800"]
    assert page.locator(".wager-limits").count() == page.locator(".bet-zone").count()
    assert before_limits == page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet,e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")
    assert page.evaluate("""() => {
      const t=document.querySelector('.wager-limit-toggle').getBoundingClientRect();
      const p=document.querySelector('.puck').getBoundingClientRect();
      return t.left>=p.right || t.right<=p.left || t.top>=p.bottom || t.bottom<=p.top;
    }""")
    toggle.click()
    assert page.locator(".wager-limits").count() == 0
    layout_before = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet, e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight])")
    assert page.get_by_role("button", name="Turn on bets", exact=True).is_visible()
    for bet in ("place-4", "buy-5", "hard-4", "field", "big-6", "big-8"):
        click(page, bet)
    assert page.locator('[data-bet="place-4"] .token-off').inner_text() == "OFF"
    assert page.locator('[data-bet="hard-4"] .token-off').count() == 1
    assert page.locator('[data-bet="place-4"]').get_attribute("data-can-place") == "true"
    assert page.locator('[data-bet="come"]').get_attribute("data-can-place") == "false"
    assert page.locator(".field-entry.premium").count() == 2
    assert page.locator(".field-separator").count() == 6
    layout_after = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet, e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight])")
    assert layout_before == layout_after, "Wager dimensions changed after placement"
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    errors += page.evaluate(GEOMETRY)
    page.get_by_role("button", name="Turn on bets", exact=True).click()
    assert page.locator(".token-off").count() == 0
    layout_on = page.locator(".bet-zone").evaluate_all(
        "(els) => els.map(e => [e.dataset.bet, e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight])")
    assert layout_before == layout_on, "Wager dimensions changed when working status changed"
    page.get_by_role("button", name="Clear Last Bet").click()
    assert page.get_by_role("button", name="Turn off bets", exact=True).is_visible()
    page.get_by_role("button", name="Clear All Bets").click()
    assert page.get_by_role("button", name="Turn on bets", exact=True).is_visible()
    assert page.locator(".wager-token").count() == 0
    assert page.locator(".game-tokens strong").inner_text() == "100.00"
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    errors += page.evaluate(GEOMETRY)
    assert not errors, errors
    page.keyboard.press("Control+Shift+D")
    assert page.locator(".dev-dialog").count() == 0, "Developer dialog leaked into production"
    click(page, "field")
    page.reload()
    page.locator(".attract-screen").wait_for()
    page.get_by_role("button", name="My Pocket", exact=True).click()
    assert page.locator(".pocket-dialog").is_visible()
    assert page.locator(".pocket-balances strong").nth(0).inner_text() == "100.00"
    assert page.locator(".pocket-balances strong").nth(1).inner_text() == "0.00"
    page.get_by_role("button", name="Close pocket").click()
    assert page.locator(".wager-token").count() == 0
    assert page.locator(".game-tokens strong").inner_text() == "0.00"
    fit(page, 800, 500)
    assert not page.evaluate(GEOMETRY), page.evaluate(GEOMETRY)
    page.close()
    print(f"PASS {width}x{height}", flush=True)

def run_history(browser, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    page.goto(URL)
    fund(page)
    page.get_by_role("button", name="Select 5 token denomination").click()
    click(page, "lay-10")
    for index in range(20):
        if not page.locator('[data-bet="lay-10"] .wager-token').count():
            click(page, "lay-10")
        page.locator(".roll").click()
        page.wait_for_function(
            "count => document.querySelectorAll('.history-card:not(.empty)').length === count",
            arg=index + 1,
        )
    slider = page.get_by_role("slider", name="History position")
    assert slider.get_attribute("aria-valuenow") == "0"
    page.get_by_role("button", name="Older rolls").click()
    assert slider.get_attribute("aria-valuenow") == "4"
    thumb = page.locator(".history-thumb").bounding_box()
    rail = slider.bounding_box()
    assert thumb and rail
    page.mouse.move(thumb["x"] + thumb["width"] / 2, thumb["y"] + thumb["height"] / 2)
    page.mouse.down()
    page.mouse.move(rail["x"] + rail["width"] + 10, rail["y"] + rail["height"] / 2, steps=8)
    page.mouse.up()
    assert slider.get_attribute("aria-valuenow") == "13"
    assert page.get_by_text("End of history", exact=True).is_visible()
    slider.focus()
    page.keyboard.press("Home")
    assert slider.get_attribute("aria-valuenow") == "0"
    page.keyboard.press("End")
    assert slider.get_attribute("aria-valuenow") == "13"
    page.keyboard.press("ArrowLeft")
    assert slider.get_attribute("aria-valuenow") == "12"
    assert page.evaluate("getSelection().toString()") == ""
    page.close()
    print(f"PASS draggable history {width}x{height}")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        options = {}
        if os.getenv("CHROMIUM_EXECUTABLE"):
            options["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
        browser = playwright.chromium.launch(**options)
        for width, height in VIEWPORTS:
            run(browser, width, height)
            run_dense(browser, width, height)
        run_history(browser, 1440, 900)
        run_history(browser, 844, 390)
        browser.close()
