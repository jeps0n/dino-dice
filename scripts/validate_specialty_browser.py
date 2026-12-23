"""Exercise specialty settlement and the visible registration pulse in Chromium."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")

with sync_playwright() as pw:
    opts = {"executable_path": os.environ["CHROMIUM_EXECUTABLE"]} if os.getenv("CHROMIUM_EXECUTABLE") else {}
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(URL)
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="PLAY NOW").click()

    page.get_by_role("button",name="Select 5 token denomination").click()
    page.locator('[data-bet="horn"]').click()
    page.get_by_role("button",name="Select 1 token denomination").click()
    page.get_by_role("button",name="Turn on bets").click()
    for wager in ("c-and-e", "hard-6"):
        page.locator(f'[data-bet="{wager}"]').click()

    def modal_geometry():
        return page.locator(".dev-dialog,.dev-next-roll,.dev-actions,.dev-arm,.dev-disarm-slot,.dev-faces").evaluate_all(
            "(els) => els.map(e => [e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])")

    def confirm(operation, heading):
        # Record the visual transform and geometry on every animation frame.
        before = modal_geometry()
        page.evaluate("""() => {
            window.pulseFrames = [];
            const sample = () => {
                const dialog = document.querySelector('.dev-dialog');
                if (!dialog) return;
                const value = dialog.querySelector('.dev-next-roll strong');
                const style = getComputedStyle(value);
                if (value.classList.contains('dev-value-pulse')) {
                    window.pulseFrames.push({
                        time: performance.now(),
                        background: getComputedStyle(dialog.querySelector('.dev-next-roll')).backgroundColor,
                        color: style.color,
                        scale: style.transform === 'none' ? 1 : new DOMMatrix(style.transform).a,
                        heading: dialog.querySelector('.dev-next-roll').getAttribute('aria-label'),
                        geometry: [...document.querySelectorAll('.dev-dialog,.dev-next-roll,.dev-actions,.dev-arm,.dev-disarm-slot,.dev-faces')]
                            .map(e => [e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight])
                    });
                }
                requestAnimationFrame(sample);
            };
            requestAnimationFrame(sample);
        }""")
        page.get_by_role("button", name=operation, exact=True).click()
        page.locator(".dev-dialog").wait_for(state="detached")
        frames = page.evaluate("window.pulseFrames")
        assert len(frames) > 3, frames
        assert frames[0]["background"] == "rgb(38, 54, 59)", frames
        assert frames[-1]["background"] == "rgb(38, 54, 59)", frames
        assert all(abs(f["scale"] - 1) < .01 and f["background"] == "rgb(38, 54, 59)"
                   for f in frames if f["time"] - frames[0]["time"] < 150), frames
        assert any(f["scale"] > 1.10 and f["background"] in ("rgb(89, 77, 112)", "rgb(88, 76, 111)", "rgb(88, 77, 112)") for f in frames), frames
        assert all(f["geometry"] == before and f["heading"] == heading for f in frames), frames
        assert 1.08 <= max(f["scale"] for f in frames) <= 1.125, frames
        assert abs(frames[-1]["scale"] - 1) < .01, frames
        assert any(f["color"] == "rgb(229, 201, 141)" or (
            int(f["color"].split("(")[1].split(",")[0]) > 170 and f["scale"] > 1.08
        ) for f in frames), frames

    def open_arm(a, b):
        page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
        page.keyboard.press("Control+Shift+D")
        page.locator(".dev-dialog").wait_for()
        for die, face in ((1,a),(2,b)):
            button = page.get_by_role("button", name=f"Die {die}: {face}")
            if button.get_attribute("aria-pressed") != "true":
                button.click()

    open_arm(1,1)
    initial = modal_geometry()
    assert page.get_by_role("button", name="DISARM", exact=True).count() == 0
    confirm("ARM","NEXT ROLL: 2")
    page.keyboard.press("Control+Shift+D")
    page.locator(".dev-dialog").wait_for()
    assert modal_geometry()[:3] == initial[:3]
    assert page.locator(".dev-disarm").bounding_box()["x"] < page.locator(".dev-arm").bounding_box()["x"]
    assert page.locator(".dev-arm").bounding_box()["width"] == page.locator(".dev-disarm").bounding_box()["width"]
    assert page.locator(".dev-arm").bounding_box()["height"] == page.locator(".dev-disarm").bounding_box()["height"]
    confirm("DISARM","NEXT ROLL: RANDOM")
    assert page.locator(".roll.dev-armed").count() == 0

    open_arm(1,1)
    confirm("ARM","NEXT ROLL: 2")
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.last-win strong').textContent === '36.75'")
    assert page.locator(".total-wager strong").inner_text() == "7.00"
    page.wait_for_function("document.querySelector('.game-tokens strong').textContent === '129.75'")
    assert page.locator(".last-bet strong").inner_text() == "7.00"
    open_arm(3,3)
    confirm("ARM","NEXT ROLL: 6")
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.last-win strong').textContent === '9.00'")
    assert page.locator(".total-wager strong").inner_text() == "1.00"
    page.wait_for_function("document.querySelector('.game-tokens strong').textContent === '138.75'")
    assert page.locator(".roll").is_disabled()
    assert not errors, errors
    browser.close()
print("PASS specialty settlement, ledger metrics, equal actions, stationary modal and purple pulse")
