"""Exercise reference-mode layout and dismissal in a running production build."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import URL, click, dismiss_odds, fund

READOUT_GEOMETRY = """() => {
  const rect = element => element.getBoundingClientRect();
  const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
  const issues = [];
  const exceptions = '.horn-center,.bonus-disc,.hop-sevens .bet-zone,.wide-zone.come,.field,.line-zone';
  for (const zone of document.querySelectorAll(exceptions)) {
    const readout = zone.querySelector('.wager-limits');
    if (!readout) continue;
    for (const marker of zone.querySelectorAll('.token-value,.token-badge,.token-lock')) {
      if (overlaps(rect(readout), rect(marker))) issues.push(zone.dataset.bet + ' covers ' + marker.className);
    }
  }
  for (const [selector, neighbors] of [
    ['.wager-limit-legend', '.brand h1,.win-display'],
    ['.table-limit-summary', '.last-win,.chip,.clear,.roll'],
  ]) {
    const readout = document.querySelector(selector);
    for (const neighbor of document.querySelectorAll(neighbors)) {
      if (overlaps(rect(readout), rect(neighbor))) issues.push(selector + ' covers ' + neighbor.className);
    }
  }
  return issues;
}"""

CABINET_GEOMETRY = """() => [...document.querySelectorAll(
  '.machine,.brand h1,.win-display,.header-balances,.control-deck,.chip,.puck,.bet-zone,.wager-token'
)].map(e => {
  const r = e.getBoundingClientRect();
  return [e.dataset.bet || e.className, r.x, r.y, r.width, r.height];
})"""


def check_limits(page):
    toggle = page.get_by_role("button", name="Show wager limits")

    def enabled():
        assert toggle.get_attribute("aria-pressed") == "true"
        assert page.locator(".wager-limit-legend").count() == 1
        assert page.locator(".table-limit-summary").inner_text().split() == ["TABLE", "MAX", "3000"]
        assert not page.evaluate(READOUT_GEOMETRY), page.evaluate(READOUT_GEOMETRY)
        assert page.evaluate("""() => {
          const r = selector => document.querySelector(selector).getBoundingClientRect();
          const label = r('.table-limit-summary'), chip = r('.chip:first-child');
          const left = r('.last-win').right, right = r('.chip:last-child').right;
          const center = (label.left + label.right) / 2;
          const y = (label.top + label.bottom) / 2;
          return Math.abs(y - (chip.top + chip.bottom) / 2) < .75 &&
            Math.min(Math.abs(center - (left + chip.left) / 2),
              Math.abs(center - (right + r('.clear').left) / 2)) < .75;
        }"""), "TABLE MAX is not centered in either approved gap"


    def dismissed():
        assert toggle.get_attribute("aria-pressed") == "false"
        assert page.locator(".wager-limits,.wager-limit-legend,.table-limit-summary").count() == 0

    fund(page)
    for wager in ("pass", "field", "horn", "bonus-small", "bonus-all", "lay-9", "lay-10"):
        click(page, wager)
    before = page.evaluate(CABINET_GEOMETRY)
    toggle.click()
    enabled()
    assert page.evaluate(CABINET_GEOMETRY) == before
    assert not page.locator(".roll").is_enabled()
    enabled()
    # Invalid attempts and denomination selection must not discard the reference.
    page.locator('[data-bet="dont-pass"]').evaluate("element => element.click()")
    enabled()
    page.get_by_role("button", name="Select 5 token denomination").click()
    enabled()
    page.get_by_role("button", name="Select 1 token denomination").click()
    page.get_by_role("tab", name="HOP BETS", exact=False).click()
    enabled()
    click(page, "hop-2-5")
    enabled()
    assert page.locator('[data-bet="hop-2-5"]').count() == 1
    click(page, "hop-3-4")
    enabled()
    page.get_by_role("button", name="Clear Last Bet").click()
    enabled()
    click(page, "hop-3-4")
    enabled()
    page.get_by_role("tab", name="HARDWAYS & PROPS", exact=False).click()
    enabled()
    for _ in range(3):
        click(page, "horn")
    # Manual toggle and accepted roll both dismiss the reference.
    toggle.click()
    dismissed()
    toggle.click()
    enabled()
    page.locator(".roll").click()
    dismissed()
    dismiss_odds(page)
    assert page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        executable = os.getenv("CHROMIUM_EXECUTABLE")
        browser = playwright.chromium.launch(**({"executable_path": executable} if executable else {}))
        for width, height in [(1920, 1080), (1440, 900), (1100, 768), (800, 600), (1920, 730)]:
            page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            page.add_init_script("Math.random = () => .4")
            page.goto(URL)
            check_limits(page)
            page.close()
            print(f"PASS wager limits {width}x{height}")
        browser.close()
