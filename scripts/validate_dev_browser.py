"""Optional manual/local Playwright smoke check. Run npm run dev before this."""
import os
from playwright.sync_api import sync_playwright
from validate_browser import dismiss_odds

URL = os.environ.get("DINO_DICE_DEV_URL", "http://localhost:5173/")
with sync_playwright() as pw:
    opts = {}
    if os.getenv("CHROMIUM_EXECUTABLE"):
        opts["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
    browser = pw.chromium.launch(**opts)
    page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.goto(URL)
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    page.locator('[data-bet="pass"]').click()
    page.locator('[data-bet="place-4"]').click()
    page.locator('[data-bet="buy-5"]').click()
    def confirm_with_trace(operation, heading):
        # Observe each rendered beat inside the browser. Polling from Python can
        # miss a 100 ms registration beat on a heavily loaded test machine.
        page.evaluate("""operation => {
            window.confirmationTrace = [];
            let previous = '';
            const observer = new MutationObserver(() => {
                const dialog = document.querySelector('.dev-dialog');
                const control = dialog?.querySelector('.dev-' + operation);
                const phase = !dialog ? 'closed' : control?.classList.contains('registering')
                    ? 'registering' : control?.classList.contains('confirmed') ? 'confirmed' : '';
                const text = control?.textContent.trim() ?? '';
                const key = phase + text;
                if (!phase || key === previous) return;
                previous = key;
                window.confirmationTrace.push({
                    phase, text, time: performance.now(),
                    geometry: dialog ? [...dialog.querySelectorAll('.dev-next-roll,.dev-actions,.dev-arm,.dev-disarm-slot,.dev-faces')].map(e => [e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight]) : null,
                    animation: phase === 'confirmed' ? (() => {
                        const panel = dialog.querySelector('.dev-next-roll');
                        const style = getComputedStyle(panel);
                        return {delay: style.animationDelay, duration: style.animationDuration,
                            offsets: panel.getAnimations()[0]?.effect.getKeyframes().map(k => k.computedOffset)};
                    })() : null,
                    heading: document.querySelector('#dev-title')?.getAttribute('aria-label'),
                    armed: !!document.querySelector('.roll.dev-armed'),
                    closeDisabled: dialog?.querySelector('[aria-label="Close developer controls"]')?.disabled
                });
                if (phase === 'closed') observer.disconnect();
            });
            observer.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
        }""", operation)
        page.get_by_role("button", name=operation.upper(), exact=True).click()
        page.locator(".dev-dialog").wait_for(state="detached")
        trace = page.evaluate("window.confirmationTrace")
        assert [beat["phase"] for beat in trace] == ["registering"] * 4 + ["confirmed", "closed"], trace
        register, confirmed, closed = trace[0], trace[-2], trace[-1]
        assert [beat["text"] for beat in trace[:4]] == [operation.upper()+"ING"+"."*i for i in range(4)], trace
        assert confirmed["text"] == operation.upper()+"ED", trace
        assert all(beat["geometry"] == register["geometry"] for beat in trace[:-1]), trace
        assert register["closeDisabled"] and confirmed["closeDisabled"], trace
        # Rendering may occur a frame or two after a timer callback under load.
        assert confirmed["time"] - register["time"] >= 370, trace
        assert closed["time"] - confirmed["time"] >= 1070, trace
        assert closed["time"] - register["time"] >= 1440, trace
        print(f"PASS {operation} cadence: {closed['time'] - register['time']:.0f}ms", flush=True)
        if page.evaluate("matchMedia('(prefers-reduced-motion: no-preference)').matches"):
            animation = confirmed["animation"]
            assert animation["delay"] == "0.2s" and animation["duration"] == "0.5s", animation
            assert animation["offsets"] == [0, .4, 1], animation
        assert confirmed["heading"] == heading, trace
        assert confirmed["armed"] == (operation == "arm"), trace
        if operation == "disarm":
            assert register["armed"], trace
        assert page.locator(".roll.dev-armed").count() == (operation == "arm")

    def arm(a, b):
        page.wait_for_function("!document.querySelector('.roll').classList.contains('rolling-status')")
        dismiss_odds(page)
        page.keyboard.press("Control+Shift+D")
        for die, face in ((1, a), (2, b)):
            button = page.get_by_role("button", name=f"Die {die}: {face}")
            if button.get_attribute("aria-pressed") != "true":
                button.click()
        confirm_with_trace("arm", f"NEXT ROLL: {a+b}")
    page.keyboard.press("Control+Shift+D")
    assert page.locator("#dev-title").get_attribute("aria-label") == "NEXT ROLL: RANDOM"
    assert page.locator(".dev-total strong").inner_text() == "-"
    assert page.get_by_role("button", name="ARM", exact=True).is_disabled()
    page.get_by_role("button", name="Die 1: 4").click()
    assert page.locator(".dev-total strong").inner_text() == "-"
    assert page.get_by_role("button", name="ARM", exact=True).is_disabled()
    page.get_by_role("button", name="Close developer controls").click()
    arm(6, 5)
    assert page.locator(".roll").is_disabled(), "Arming must not bypass the working minimum"
    page.get_by_role("button", name="Clear Last Bet").click()
    page.get_by_role("button", name="Clear All Bets").click()
    for _ in range(3):
        page.locator('[data-bet="pass"]').click()
    assert page.locator(".roll").is_enabled()
    assert page.locator(".roll.dev-armed").count() == 1
    page.keyboard.press("Control+Shift+D")
    assert page.locator("#dev-title").get_attribute("aria-label") == "NEXT ROLL: 11"
    page.get_by_role("button", name="Die 1: 2").click()
    page.get_by_role("button", name="Die 2: 2").click()
    assert page.locator("#dev-title").get_attribute("aria-label") == "NEXT ROLL: 11"
    page.get_by_role("button", name="Close developer controls").click()
    assert page.locator(".roll.dev-armed").count() == 1
    page.keyboard.press("Control+Shift+D")
    assert page.locator("#dev-title").get_attribute("aria-label") == "NEXT ROLL: 11"
    assert page.get_by_role("button", name="Die 1: 6").get_attribute("aria-pressed") == "true"
    assert page.get_by_role("button", name="Die 2: 5").get_attribute("aria-pressed") == "true"
    page.keyboard.press("Escape")
    page.emulate_media(reduced_motion="no-preference")
    arm(3, 3)
    page.keyboard.press("Control+Shift+D")
    confirm_with_trace("disarm", "NEXT ROLL: RANDOM")
    page.emulate_media(reduced_motion="reduce")
    arm(3, 3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.roll-result strong').textContent === '6'")
    assert page.locator(".roll.dev-armed").count() == 0
    assert page.locator('[data-bet="pass"] .token-lock').count() == 1
    dismiss_odds(page)
    page.locator('[data-bet="pass-odds"]').click()
    arm(3, 3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.roll-announcement').textContent === 'WINNER'")
    assert page.locator('[data-bet="pass"] .wager-token').count() == 1
    assert page.locator('[data-bet="pass-odds"] .wager-token').count() == 0
    assert page.locator(".game-tokens strong").inner_text() == "101.20"
    assert page.locator('[data-bet="pass"] .token-lock').count() == 0
    # FIELD and BIG are self-service working wagers even when Place/Buy are OFF.
    page.get_by_role("button", name="Clear All Bets").click()
    for wager in ("field", "big-6", "big-8"):
        page.locator(f'[data-bet="{wager}"]').click()
        assert page.locator(f'[data-bet="{wager}"] .token-off').count() == 0
    assert page.locator(".roll").is_enabled()
    arm(1, 1)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.roll-result strong').textContent === '2'")
    assert page.locator('[data-bet="field"] .wager-token').count() == 0
    assert page.locator(".roll-announcement").inner_text() == "CRAPS"
    assert page.locator(".roll-announcement").get_attribute("data-outcome") == "craps"
    assert page.locator('.game-tokens strong').inner_text() == "104.20"
    assert page.locator(".win-display").inner_text() == "Win 3.00"
    page.locator('[data-bet="field"]').click()
    arm(3, 3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.roll-result strong').textContent === '6'")
    assert page.locator('[data-bet="big-6"] .wager-token').count() == 1
    assert page.locator('[data-bet="big-8"] .wager-token').count() == 1
    assert page.locator('.game-tokens strong').inner_text() == "104.20"
    assert page.locator(".win-display").inner_text() == "Win 1.00"
    # Increase the retained Big stake and verify the next return.
    page.locator('[data-bet="big-6"]').click()
    arm(3, 3)
    page.locator(".roll").click()
    page.wait_for_function("document.querySelector('.win-display').textContent === 'Win 2.00'")
    # Opposing labels share one felt color and use text-only restriction.
    page.locator('[data-bet="lay-9"]').click()
    assert page.locator('[data-bet="place-9"]').get_attribute("data-opposed") == "true"
    assert page.locator('[data-bet="buy-9"]').get_attribute("data-can-place") == "false"
    # Toggle selected face off without disturbing its partner.
    page.keyboard.press("Control+Shift+D")
    first = page.get_by_role("button", name="Die 1: 4")
    second = page.get_by_role("button", name="Die 2: 5")
    first.click()
    second.click()
    first.click()
    assert first.get_attribute("aria-pressed") == "false"
    assert second.get_attribute("aria-pressed") == "true"
    assert page.locator(".dev-total strong").inner_text() == "-"
    assert page.get_by_role("button", name="ARM", exact=True).is_disabled()
    assert page.locator("#dev-title").get_attribute("aria-label") == "NEXT ROLL: RANDOM"
    page.get_by_role("button", name="Close developer controls").click()
    # Exercise the real animation duration and repeat an identical winning return.
    page.reload()
    page.emulate_media(reduced_motion="no-preference")
    page.get_by_role("button", name="My Pocket", exact=True).click()
    page.get_by_role("button", name="Stage 100 tokens").click()
    page.get_by_role("button", name="Add Tokens").click()
    page.get_by_role("button", name="Close pocket").click()
    for _ in range(3):
        page.locator('[data-bet="pass"]').click()
    stationary = page.locator(".dice-pair").bounding_box()
    def roll_and_verify_clear():
        page.evaluate("""() => {
            window.rollStart = null;
            const observer = new MutationObserver(() => {
                if (!document.querySelector('.roll.rolling-status')) return;
                window.rollStart = document.querySelector('.win-display').textContent;
                observer.disconnect();
            });
            observer.observe(document.body, {subtree: true, childList: true, attributes: true, characterData: true});
        }""")
        page.locator(".roll").click()
        page.wait_for_function("window.rollStart !== null")
        assert page.evaluate("window.rollStart") == ""

    for _ in range(2):
        arm(5, 6)
        roll_and_verify_clear()
        page.wait_for_function("document.querySelector('.win-display').textContent === 'Win 3.00'")
        assert page.locator('[data-bet="pass"] .wager-token').count() == 1
        assert page.locator(".roll-announcement").inner_text() == "WINNER"
        assert page.locator(".dice-pair").bounding_box() == stationary
    arm(1, 1)
    # The live display expires independently; the last completed win persists.
    assert page.locator(".last-win strong").inner_text() == "3.00"
    roll_and_verify_clear()
    page.wait_for_function("document.querySelector('.roll-result strong').textContent === '2'")
    assert page.locator(".win-display").inner_text() == ""
    assert page.locator(".roll-announcement").inner_text() == "CRAPS"
    assert page.locator(".dice-pair").bounding_box() == stationary
    assert not errors, errors
    browser.close()
print("PASS development-only roll controls and deterministic settlement")
