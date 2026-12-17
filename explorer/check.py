"""Check the artefact demo through the bundled HTML, with network access disabled."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

bundle = Path(__file__).resolve().parents[1] / "public" / "explorer.html"
axe = bundle.parent.parent / ".cache" / "node_modules" / "axe-core" / "axe.min.js"


def exercise(browser, origin, width, height):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda route: route.abort())
    page.goto(bundle.as_uri())
    expect(page.locator("#stage canvas")).to_be_visible()
    expect(page.locator("#object-title")).to_have_text("Bronze torso of a youth")
    expect(page.locator("#photo")).to_have_js_property("complete", True)
    assert page.locator("#photo").evaluate("(photo) => photo.naturalWidth > 0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if axe.is_file():
        page.add_script_tag(path=axe)
        violations = page.evaluate("""async () => (await axe.run(document, {
            runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}
        })).violations.map(v => v.id)""")
        assert not violations, violations
    page.get_by_role("button", name="Find on map").click()
    assert page.evaluate("view.viewManager.getViewports()[0].longitude") == 42.5
    page.get_by_role("button", name="Dmanisi", exact=True).focus()
    page.keyboard.press("Enter")
    expect(page.locator("#object-title")).to_have_text("Skull 5")
    assert abs(page.evaluate("view.viewManager.getViewports()[0].longitude") - 44.35) < .001
    expect(page.locator("#open-atlas")).to_have_attribute("href", "index.html#view=map&site=dmanisi")
    page.get_by_role("button", name="Enlarge photograph").click()
    expect(page.locator("#full-photo")).to_have_attribute("alt", "Skull 5")
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_be_hidden()
    page.get_by_role("button", name="Dzalisi", exact=True).click()
    expect(page.locator("#object-title")).to_have_text("Dionysus and Ariadne")
    page.get_by_role("link", name="All find sites").click()
    assert abs(page.evaluate("view.viewManager.getViewports()[0].longitude") - 43.36) < .001
    stage = page.locator("#stage")
    stage.scroll_into_view_if_needed()
    vani = page.evaluate("view.viewManager.getViewports()[0].project([42.5, 42.09])")
    stage.click(position={"x": vani[0] + 1, "y": vani[1] + 1})
    expect(page.locator("#object-title")).to_have_text("Bronze torso of a youth")
    page.get_by_role("button", name="Site registry").click()
    expect(page.locator("#total")).to_have_text("3,175 records")
    page.locator("#query").fill("#49968")
    expect(page.locator("#total")).to_have_text("1 records")
    expect(page.locator("#source")).to_have_attribute("href", "https://memkvidreoba.gov.ge/immovable-monument/49968")
    page.get_by_role("button", name="Reset").click()
    page.get_by_role("button", name="3D density").click()
    assert page.evaluate("view.props.layers.some(layer => layer && layer.id === 'density')")
    page.get_by_role("button", name="Artefacts", exact=True).click()
    expect(page.locator("#object-title")).to_have_text("Bronze torso of a youth")
    page.get_by_role("link", name="All find sites").click()
    assert page.evaluate("view.viewManager.getViewports()[0].pitch") == 0
    page.set_viewport_size({"width": width + 10, "height": height})
    assert page.evaluate("view.viewManager.getViewports()[0].pitch") == 0
    page.get_by_role("button", name="Site registry").click()
    assert page.evaluate("view.viewManager.getViewports()[0].pitch") == 43
    page.goto(origin + "/explorer.html")
    page.get_by_role("button", name="Dzalisi", exact=True).click()
    page.locator("#open-atlas").click()
    page.wait_for_url("**/index.html#**site=dzalisi")
    expect(page.locator("#detail h2")).to_have_text("Dzalisi")
    expect(page.locator("#deck-explorer")).to_have_attribute("href", "explorer.html")
    assert not errors, errors
    page.close()
    print(f"{width}px offline round trip passed", flush=True)


handler = partial(SimpleHTTPRequestHandler, directory=bundle.parent)
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    browser = playwright.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    for size in [(1440, 900), (390, 844)]:
        exercise(browser, origin, *size)
    fallback = browser.new_page()
    fallback.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
    fallback.goto(bundle.as_uri())
    expect(fallback.locator("#map-caption")).to_contain_text("WebGL 2")
    fallback.get_by_role("button", name="Dmanisi", exact=True).click()
    expect(fallback.locator("#object-title")).to_have_text("Skull 5")
    fallback.get_by_role("button", name="Site registry").click()
    expect(fallback.locator("#total")).to_have_text("3,175 records")
    print("WebGL fallback passed", flush=True)
