"""Run local-only integration journeys with Chromium and optional axe-core."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Public(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory="public", **kw)

    def log_message(self, format, *args):
        pass


def opening(page, mobile):
    """Use actual wheel and finger input before exercising navigation shortcuts."""
    page.wait_for_selector("#journey")
    assert page.locator("html").get_attribute("lang") == "en"
    assert page.locator("main").evaluate("node => node.inert")
    assert page.locator(".mark img").evaluate("img => img.complete && img.naturalWidth > 0")
    assert page.locator(".caption h2").inner_text() == "The gold of Vani"
    film = page.locator("#journey video")
    page.wait_for_function("""() => {
        const v = document.querySelector('#journey video');
        return v?.currentTime > 0 && Number(getComputedStyle(v).opacity) > 0;
    }""")
    assert film.evaluate("v => v.muted && v.loop && v.playsInline && !v.controls")
    page.click(".motion")
    assert film.evaluate("v => v.paused")
    page.click(".motion")
    page.wait_for_function("!document.querySelector('#journey video').paused")
    if mobile:
        session = page.context.new_cdp_session(page)
        for step in range(9):
            session.send(
                "Input.dispatchTouchEvent",
                {
                    "type": "touchMove" if step else "touchStart",
                    "touchPoints": [{"x": 190, "y": 480 - step * 30}],
                },
            )
            page.wait_for_timeout(16)
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        session.detach()
    else:
        page.mouse.move(900, 420)
        page.mouse.wheel(0, 120)

    def chapter(heading):
        page.wait_for_function(
            """s => document.querySelector('.caption h2')?.textContent === s &&
            document.querySelector('.caption').style.opacity === '1'""",
            arg=heading,
        )
        assert page.evaluate("""() => {
            const box = document.querySelector('.caption').getBoundingClientRect();
            const bottom = document.querySelector('.scene-foot').getBoundingClientRect();
            const scene = document.querySelector('#journey');
            return box.bottom < bottom.top && scene.scrollWidth <= scene.clientWidth;
        }""")

    chapter("Hidden deer")
    assert "GNM 1-2005/1" in page.inner_text(".caption")
    assert page.locator('#journey a[href="explorer.html"]').count() == 0
    assert page.locator('.caption a[href$="/objects/headdress/"]').count() == 1
    page.wait_for_function("() => document.querySelector('.loupe')?.offsetWidth > 0")
    lens = page.locator(".loupe")
    original = lens.bounding_box()
    assert original
    x = original["x"] + original["width"] * 1.25
    y = original["y"] + original["height"] / 2
    if mobile:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.move(x, y)
    page.wait_for_function(
        "(left) => document.querySelector('.loupe').getBoundingClientRect().x > left + 10",
        arg=original["x"],
    )
    lens.focus()
    before = lens.bounding_box()
    assert before
    page.keyboard.press("ArrowRight")
    page.wait_for_function("(x) => document.querySelector('.loupe').getBoundingClientRect().x > x", arg=before["x"])
    assert page.locator(".caption h2").inner_text() == "Hidden deer"
    page.click(".translate")
    chapter("დამალული ირმები")
    page.click(".translate")
    page.keyboard.press("ArrowDown")
    chapter("Vani")
    assert "Grave 24" in page.inner_text(".caption")
    assert page.locator('.caption a[href*="unesco.org"]').count() == 1
    assert film.evaluate("v => !v.paused")
    page.click(".return")
    chapter("Hidden deer")
    page.keyboard.press("Home")
    chapter("The gold of Vani")
    page.keyboard.press("End")
    chapter("Through time")
    page.click(".next")
    page.wait_for_selector("#journey", state="detached")
    page.wait_for_selector(".handoff", state="detached")
    assert page.locator("#universe").get_attribute("aria-pressed") == "true"
    assert page.inner_text("#detail h2") == "Vani"
    assert "site=vani" in page.url
    assert "vani-gold" in (page.locator("#detail .hero img").get_attribute("src") or "")
    page.click(".hero")
    assert "Adam Jones" in page.inner_text("dialog")
    page.keyboard.press("Escape")
    page.reload()
    page.wait_for_selector(".pin.active")
    assert page.locator("#journey").count() == 0
    page.click("#replay")
    chapter("The gold of Vani")
    page.locator(".next").click()
    chapter("Hidden deer")
    lens.focus()
    page.keyboard.press("End")
    chapter("Through time")
    assert page.evaluate("document.activeElement.id === 'journey'")
    page.keyboard.press("Escape")
    assert page.inner_text("#detail h2") == "Vani"
    assert page.locator("#journey").count() == 0
    print("Opening passed", "touch" if mobile else "wheel", flush=True)


def exercise(browser, origin, width, height):
    p = browser.new_page(viewport={"width": width, "height": height}, has_touch=width < 700, is_mobile=width < 700)
    p.set_default_timeout(3700)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.route(
        "**/*",
        lambda route: (
            route.continue_()
            if route.request.url.startswith(origin + "/")
            else route.abort()
        ),
    )
    p.goto(origin)
    p.wait_for_selector(".spiral canvas")
    assert p.url == origin + "/"
    assert p.locator("#journey").count() == 0
    assert "#10291" in p.inner_text(".skyFoot")
    p.keyboard.press("Escape")
    p.click("#replay")
    p.wait_for_selector("#journey")

    def audit():
        if Path(".cache/node_modules/axe-core/axe.min.js").exists():
            p.add_script_tag(path=".cache/node_modules/axe-core/axe.min.js")
            issues = p.evaluate(
                """async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])"""
            )
            print(width, "axe", issues, flush=True)
            assert not issues

    audit()
    opening(p, width < 700)
    # A missing movie must leave the still, lens, site and controls usable.
    p.route("**/cinema/flight.mp4", lambda route: route.abort())
    p.goto(origin + "/index.html#view=journey")
    p.wait_for_function("document.querySelector('#journey video')?.error")
    assert p.locator(".terrain").evaluate(
        "e => getComputedStyle(e).backgroundImage.includes('flight.webp')"
    )
    p.click(".locate")
    p.wait_for_selector('#journey[data-scene="2"]')
    p.keyboard.press("ArrowUp")
    p.wait_for_selector(".loupe")
    p.unroute("**/cinema/flight.mp4")
    p.reload()
    p.wait_for_function("document.querySelector('#journey video')?.currentTime > 0")
    p.locator("#journey .skip").click()
    p.wait_for_selector(".pin.active")
    assert p.inner_text("h2") == "Vardzia"
    companion = p.locator('#deck-explorer')
    if companion.count():
        assert companion.get_attribute("href") == "explorer.html"
        assert p.request.get(origin + "/explorer.html").ok
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert p.locator('#detail a[href$="/8259"]').count() == 1

    audit()
    p.click(".hero")
    assert "Alexkom000" in p.inner_text("dialog")
    p.keyboard.press("Escape")
    p.click("summary")
    assert p.locator("details[open] a").count() >= 3
    p.click('[data-e="bronze"]')
    assert "Trialeti" in p.inner_text("h2")
    assert "488" in p.inner_text("#count")
    p.click("#universe")
    p.wait_for_timeout(120)
    canvas = p.locator("#sky")
    before = canvas.screenshot()
    canvas.focus()
    p.keyboard.press("ArrowLeft")
    p.wait_for_timeout(120)
    assert canvas.screenshot() != before
    p.click("#all")
    p.click("#map")
    p.keyboard.press("/")
    assert p.evaluate("document.activeElement.id") == "query"
    p.keyboard.type("49968")
    p.keyboard.press("Enter")
    assert "Late Bronze" in p.inner_text("#detail") and "Early Iron" in p.inner_text(
        "#detail"
    )
    p.click('[data-e="iron"]')
    assert "49968" in p.inner_text("#detail")
    p.click("#lang")
    assert "ბრინჯაოს" in p.inner_text("h2")
    p.click("#all")
    p.fill("#query", "დმანისი")
    p.keyboard.press("Enter")
    assert "დმანისი" in p.inner_text("h2")
    p.click("#lang")
    p.reload()
    p.wait_for_selector("h2")
    assert p.inner_text("h2") == "Dmanisi"
    p.click("#dismiss")
    p.click("#index")
    p.click("#filters")
    p.select_option("#kind", "uncertain")
    assert "972" in p.inner_text("#count")
    p.click("#clear")
    p.fill("#query", "no matches xyz")
    p.click("#empty button")
    assert p.locator("#catalog .result").count() == 60
    p.click("#load")
    assert p.locator("#catalog .result").count() == 160
    p.fill("#query", "vani")
    p.click('#catalog [data-id="vani"]')
    assert p.inner_text("h2") == "Vani"
    p.fill("#query", "")
    p.click("#map")
    p.click("#play")
    assert p.locator('[data-e="paleo"]').get_attribute("aria-pressed") == "true"
    p.click("#play")
    p.click("#about")
    assert p.locator("dialog").is_visible()
    p.keyboard.press("Escape")
    p.route("**/registry.json", lambda route: route.abort())
    p.reload()
    p.wait_for_selector("#empty button")
    p.unroute("**/registry.json")
    p.click("#empty button")
    p.wait_for_selector(".pin.active")
    assert not errors, errors
    print(width, "journey passed", flush=True)
    p.close()


if __name__ == "__main__":
    with (
        ThreadingHTTPServer(("127.0.0.1", 0), Public) as server,
        sync_playwright() as pw,
    ):
        Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(channel="chrome")
        for size in [(1440, 900), (390, 844)]:
            exercise(b, "http://127.0.0.1:" + str(server.server_port), *size)
        offline = Path("Atlas.html")
        if offline.exists():
            ctx = b.new_context(offline=True)
            page = ctx.new_page()
            page.set_default_timeout(3700)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.emulate_media(reduced_motion="reduce")
            page.goto(offline.resolve().as_uri() + "#view=journey")
            page.wait_for_function("document.querySelector('#journey video')?.paused")
            assert page.locator("#journey video").evaluate("v => v.currentTime === 0")
            page.click(".motion")
            page.wait_for_function("document.querySelector('#journey video').currentTime > 0")
            page.click(".motion")
            page.locator(".next").click()
            page.wait_for_selector('.caption h2:text("Hidden deer")')
            page.wait_for_selector('.loupe')
            assert page.locator('a[href="explorer.html"]').count() == 0
            assert 'skull-5.webp' not in offline.read_text()
            assert page.locator(".mark img").evaluate("img => img.naturalWidth > 0")
            page.locator("#journey .skip").click()
            page.wait_for_selector(".pin.active")
            assert page.locator('a[href="explorer.html"]').count() == 0
            assert not page.locator('a[href]').evaluate_all(
                "links=>links.filter(a=>a.protocol==='file:').map(a=>a.href)"
            )
            assert page.locator(".hero img").evaluate("img=>img.naturalWidth>0")
            assert page.evaluate("document.fonts.check('16px DM')")
            page.click("#universe")
            page.click('[data-e="paleo"]')
            assert page.inner_text("h2") == "Dmanisi" and not errors, errors
            print("Offline journey passed")
        b.close()
        server.shutdown()
