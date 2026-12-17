"""Measure the drawn Vani marker, not a timer or decorative dust."""
import math
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


def exercise(browser, url, width, reduced=False):
    page = browser.new_page(
        viewport={"width": width, "height": 844 if width < 600 else 704},
        has_touch=width < 600,
        offline=url.startswith("file:"),
        reduced_motion="reduce" if reduced else "no-preference",
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(5000)
    page.add_init_script("""
        window.samples = [];
        const original = CanvasRenderingContext2D.prototype.arc;
        CanvasRenderingContext2D.prototype.arc = function(x, y, r, ...args) {
          if (r === 3.5 && this.canvas.matches('.spiral canvas'))
            samples.push([x, y, performance.now()]);
          return original.call(this, x, y, r, ...args);
        };
    """)
    page.goto(url + "#view=constellation")
    canvas = page.locator(".spiral canvas")
    canvas.wait_for()
    page.wait_for_function("samples.length > 0")
    toggle = page.locator(".skyMotion")

    def movement(ms):
        start = page.evaluate("samples.at(-1)")
        page.wait_for_timeout(ms)
        end = page.evaluate("samples.at(-1)")
        return math.dist(start[:2], end[:2])

    idle = movement(950)
    print(width, "reduced", reduced, "idle displacement", round(idle, 1), flush=True)
    if reduced:
        assert idle == 0
    else:
        assert idle > width * 0.008, "Spiral is stationary"
        toggle.click()
        assert movement(350) == 0
    canvas.press("Home")
    assert movement(250) == 0
    canvas.press("ArrowRight")
    page.wait_for_timeout(120)
    assert movement(300) == 0
    toggle.click()
    assert movement(700) > 2
    if not reduced:
        canvas.press("Home")
        if width > 600:
            # Follow the projected point. Hard-coded coordinates go stale in orbit.
            x, y = page.evaluate("samples.at(-1).slice(0, 2)")
            page.mouse.move(x, y)
            page.wait_for_selector(".skyPreview img")
            assert "Vani" in page.inner_text(".skyPreview")
            assert movement(320) == 0
            page.mouse.move(60, 200)
            assert movement(550) > 2
        canvas.press("Home")
        if width < 600:
            session = page.context.new_cdp_session(page)
            for i in range(5):
                session.send("Input.dispatchTouchEvent", {
                    "type": "touchMove" if i else "touchStart",
                    "touchPoints": [{"x": 55 + i * 12, "y": 350}],
                })
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            session.detach()
        else:
            page.mouse.move(60, 200)
            page.mouse.down()
            page.mouse.move(210, 200, steps=4)
            page.mouse.up()
        page.wait_for_timeout(100)
        coast = movement(360)
        print(width, "coast", round(coast, 1), flush=True)
        assert coast > width * 0.012, "Flick lost momentum"
        page.emulate_media(reduced_motion="reduce")
        page.wait_for_function("document.querySelector('.skyMotion').title === 'Start rotation'")
        assert movement(300) == 0
    canvas.press("Escape")
    page.wait_for_selector(".spiral canvas", state="detached")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else Path("Atlas.html").resolve().as_uri()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for size in (1068, 390):
            exercise(browser, target, size)
        exercise(browser, target, 390, True)
        browser.close()
