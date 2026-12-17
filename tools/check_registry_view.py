"""Offline smoke checks for the deck.gl registry. Run from the atlas root."""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def exercise(browser, width, path):
    page = browser.new_page(viewport={"width": width, "height": 850}, offline=True)
    page.set_default_timeout(4500)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(path.resolve().as_uri())
    integrated = page.locator("#registry-mode").count() > 0
    if integrated:
        page.click("#registry-mode")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#stage canvas").is_visible()
    assert page.locator("#pick option").count() == 3176
    page.select_option("#epoch", "bronze")
    assert page.locator("#pick option").count() == 489
    page.select_option("#quality", "yes")
    assert page.locator("#pick option").count() == 259
    page.focus("#tilt")
    page.keyboard.press("Enter")
    page.wait_for_function("view.props.layers.some(l => l && l.id === 'density')")
    page.wait_for_timeout(450)
    assert page.get_attribute("#tilt", "aria-pressed") == "true"
    page.click("#reset")
    page.select_option("#pick", "6150")
    if integrated:
        assert page.locator("#peers").is_visible()
        page.select_option("#peers", "6151")
        assert page.get_attribute("#source", "href").endswith("/6151")
    page.fill("#query", "49968")
    assert "Bronze Age / Iron Age" in page.inner_text("#info")
    assert page.get_attribute("#source", "href").endswith("/49968")
    page.fill("#query", "zero-results-test")
    assert page.locator("#source").is_hidden()
    assert "No matches" in page.inner_text("#info")
    page.click("#reset")
    assert page.locator("#pick option").count() == 3176
    assert not errors, errors
    print(path, width, "passed")
    page.close()


if __name__ == "__main__":
    rows = json.loads(Path("public/registry.json").read_text())
    assert len({r["id"] for r in rows}) == 3175
    assert len({(r["lon"], r["lat"]) for r in rows}) == 2165
    assert sum(not r["precise"] and "bronze" in r["epochs"] for r in rows) == 258
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        for name in ["explorer.html", "universe.html"]:
            for size in [1280, 375]:
                exercise(browser, size, Path("public") / name)
        browser.close()
