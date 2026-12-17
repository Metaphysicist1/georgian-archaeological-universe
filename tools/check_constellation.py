"""Exercise the spiral entry in an existing local atlas and its offline bundle."""

from pathlib import Path

from playwright.sync_api import sync_playwright


def exercise(browser, url, mobile=False):
    width, height = (390, 844) if mobile else (1068, 704)
    page = browser.new_page(
        viewport={"width": width, "height": height},
        has_touch=mobile,
        offline=url.startswith("file:"),
        reduced_motion="reduce",
    )
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url + "#view=constellation")
    canvas = page.locator(".spiral canvas")
    canvas.wait_for()
    assert "#10291" in page.inner_text(".skyFoot")
    if mobile:
        page.touchscreen.tap(120, 397)
    else:
        page.mouse.move(350, 304)
    page.wait_for_function(
        "document.querySelector('.skyPreview img')?.naturalWidth > 0"
    )
    assert "Adam Jones" in page.inner_text(".skyPreview")
    if not mobile:
        page.mouse.click(350, 304)
        page.wait_for_timeout(750)
    assert "Vani" in page.inner_text(".skyFoot h3")
    for expected in ["Bronze torso", "Nike", "bracelets", "Gold headdress"]:
        page.click(".skyPreview .nextFind")
        assert expected in page.inner_text(".skyPreview")
        page.wait_for_function(
            "document.querySelector('.skyPreview img')?.naturalWidth > 0"
        )
    page.click(".skyOpen")
    page.wait_for_selector("#detail a[href$='/10291']", state="attached")
    assert page.inner_text("#detail h2") == "Vani"
    assert page.locator("#detail a[href$='/10291']").count() == 1
    page.click("#findPhotos")
    page.click(".findViewer .nextFind")
    assert "GNM 2:996-43" in page.inner_text(".findViewer")
    page.keyboard.press("Escape")
    page.click("#dismiss")
    page.click("#universe")
    page.click("#showSpiral")
    page.click(".skyNext")
    assert "Vani" != page.inner_text(".skyFoot h3")
    canvas.focus()
    canvas.press("Enter")
    assert page.locator(".skyPreview a").count() >= 2
    canvas.press("Home")
    assert not page.locator(".skyPreview").is_visible()
    before = canvas.screenshot()
    canvas.press("ArrowRight")
    assert before != canvas.screenshot()
    canvas.press("Home")
    page.mouse.move(60, 200)
    page.mouse.down()
    page.mouse.move(165, 230, steps=4)
    page.mouse.up()
    assert before != canvas.screenshot()
    assert "Vani" == page.inner_text(".skyFoot h3")
    canvas.press("Home")
    if mobile:
        seen = set()
        for _ in range(15):
            page.click(".skyNext")
            page.wait_for_function(
                "document.querySelector('.skyPreview img')?.naturalWidth > 0"
            )
            assert page.inner_text(".skyFoot h3") == page.inner_text(
                ".skyPreview strong"
            )
            seen.add(page.inner_text(".skyFoot a"))
        assert len(seen) == 15
    else:
        # A dense part of the spiral has no linked photograph.
        page.mouse.click(516, 344)
        page.wait_for_selector(".skyPreview")
        assert "No linked photograph" in page.inner_text(".skyPreview")
        assert not page.locator(".skyPreview img").is_visible()
        assert "10291" not in page.inner_text(".skyFoot")
    canvas.press("Escape")
    page.wait_for_selector("#showSpiral")
    assert not page.locator("#dialog").is_visible()
    if not url.startswith("file:"):
        page.route("**/vani-gold.jpg", lambda route: route.abort())
        page.click("#showSpiral")
        page.mouse.move(350, 304)
        page.wait_for_selector('.skyPreview span:text("Photo unavailable")')
        page.click(".skyNext")
        page.wait_for_function(
            "document.querySelector('.skyPreview img')?.naturalWidth > 0"
        )
        print("Image failure and recovery passed")
    assert not errors, errors
    print(width, "photo, source, map, orbit, keyboard and reset passed")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        exercise(browser, "http://127.0.0.1:4393/")
        exercise(browser, Path("Atlas.html").resolve().as_uri(), True)
        browser.close()
