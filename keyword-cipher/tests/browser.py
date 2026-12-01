"""Run with Playwright, an installed Chromium and a valid .ttf/.otf fixture."""
import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO"
    "+Xbp8AAAAASUVORK5CYII="
)


def upload(page, label, source):
    with page.expect_file_chooser() as chooser:
        page.get_by_role("button", name=label, exact=True).first.click()
    chooser.value.set_files(source)
    page.get_by_role("status").first.wait_for()


def download(page, label, target):
    with page.expect_download() as item:
        page.get_by_role("button", name=label, exact=True).first.click()
    item.value.save_as(target)


def check_embed(browser, game_file):
    context = browser.new_context(permissions=["clipboard-read", "clipboard-write"])
    editor = "https://editor.example.test"
    hosted = "https://game.example.test/my-puzzle.html?room=1&clue=2"
    context.route(editor + "/**", lambda route: route.fulfill(
        path=ROOT / "keyword-cipher" / route.request.url.removeprefix(editor + "/")
    ))
    context.route("https://game.example.test/**", lambda route: route.fulfill(
        path=game_file, content_type="text/html"
    ))
    page = context.new_page()
    page.set_default_timeout(7000)
    page.goto(editor + "/index.html")
    page.get_by_role("button", name="Export game ↓", exact=True).click()
    page.get_by_role("tab", name="Download HTML").press("ArrowRight")
    assert page.get_by_role("tab", name="Embed iframe").get_attribute("aria-selected") == "true"
    url = page.get_by_label("Game URL")
    code = page.get_by_label("iframe code", exact=True)
    copy = page.get_by_role("button", name="Copy iframe Code")
    preview = page.get_by_role("button", name="Preview Embed")
    url.fill("javascript:alert(1)")
    assert copy.is_disabled() and preview.is_disabled()
    url.fill(hosted)
    fixed = code.input_value()
    assert 'width="960"' in fixed and 'height="540"' in fixed and "allowfullscreen" in fixed
    assert "room=1&amp;clue=2" in fixed
    page.get_by_label("Width (px)").fill("480")
    page.get_by_label("Height (px)").fill("270")
    preview.click()
    frame = page.locator("#embed-frame iframe")
    assert frame.bounding_box()["width"] == 480
    assert frame.bounding_box()["height"] == 270
    embedded = page.frame_locator("#embed-frame iframe")
    embedded.locator("#ip-keyword").fill("PEAR")
    embedded.get_by_role("button", name="Check keyword").click()
    embedded.get_by_text("Keyword accepted.").wait_for()
    page.get_by_label("Width (px)").fill("0")
    assert copy.is_disabled()
    page.get_by_label("Width (px)").fill("960")
    page.get_by_label("Height (px)").fill("540")
    page.get_by_label("Responsive sizing").check()
    page.get_by_label("Allow fullscreen").uncheck()
    page.get_by_label("Show border").check()
    responsive = code.input_value()
    assert "aspect-ratio:960 / 540" in responsive
    assert "border:1px solid" in responsive and "allowfullscreen" not in responsive
    copy.click()
    page.get_by_text("Iframe code copied.").wait_for()
    assert page.evaluate("navigator.clipboard.readText()") == responsive
    preview.click()
    bounds = frame.bounding_box()
    assert bounds["width"] < 960 and abs(bounds["width"]/bounds["height"] - 16/9) < .01
    page.set_viewport_size({"width": 390, "height": 844})
    narrow = frame.bounding_box()
    assert narrow["width"] < bounds["width"] and abs(narrow["width"]/narrow["height"] - 16/9) < .01
    page.get_by_role("button", name="Close").click()
    frame.wait_for(state="detached")
    context.close()
    print("PASS: iframe dialog, validation, clipboard, hosted gameplay and responsive preview")


def run(browser, font, directory):
    context = browser.new_context(viewport={"width": 1366, "height": 900})
    context.set_offline(True)
    page = context.new_page()
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "index.html").as_uri())
    page.get_by_role("link", name="Open builder").click()
    assert page.get_by_label("Puzzle title", exact=True).input_value() == "The Mysterious Letter"
    assert page.locator(".ip-cell").count() == 25
    page.get_by_role("button", name="Test decryption").click()
    assert "red mitten" in page.locator(".decoded-test").inner_text()
    page.get_by_role("button", name="Play", exact=True).click()
    page.get_by_role("button", name="Next hint").click()
    page.get_by_text("Think of a green fruit with a narrow neck.").wait_for()
    page.get_by_role("button", name="Edit", exact=True).click()
    page.get_by_label("Viewport").select_option("mobile")
    assert page.locator("#viewport-frame").bounding_box()["width"] <= 390
    page.get_by_label("Viewport").select_option("desktop")
    paper = directory / "paper.png"
    paper.write_bytes(PNG)
    page.get_by_role("button", name="Design", exact=True).click()
    upload(page, "Upload letter artwork", paper)
    page.get_by_role("button", name="Replace letter artwork").wait_for()
    upload(page, "Upload decoder artwork", paper)
    page.get_by_role("button", name="Replace decoder artwork").wait_for()
    upload(page, "Add decoration", paper)
    page.locator(".ip-decoration img").wait_for()
    page.locator(".ip-decoration").drag_to(page.locator(".ip-stage"), target_position={"x": 280, "y": 150})
    moved = page.locator(".ip-decoration").evaluate("(node) => node.style.left")
    assert moved != "70%"
    page.get_by_role("button", name="Undo", exact=True).click()
    assert page.locator(".ip-decoration").evaluate("(node) => node.style.left") == "70%"
    page.get_by_role("button", name="Redo", exact=True).click()
    assert page.locator(".ip-decoration").evaluate("(node) => node.style.left") == moved
    page.get_by_role("button", name="Fonts", exact=True).click()
    upload(page, "Upload font", font)
    page.locator(".font-sample").wait_for()
    assert page.get_by_label("Font family").input_value().startswith("InkyFont-")
    page.get_by_role("button", name="Project", exact=True).click()
    project_file = directory / "project.json"
    download(page, "Export project JSON", project_file)
    data = json.loads(project_file.read_text())
    assert data["design"]["fonts"][0]["src"].startswith("data:font/")
    assert sum(layer["src"].startswith("data:image/png") for layer in data["design"]["layers"]) == 3
    page.get_by_role("button", name="Save project", exact=True).first.click()
    page.reload()
    page.locator(".ip-sheet img").wait_for()
    assert page.locator(".ip-decoration").evaluate("(node) => node.style.left") == moved
    page.get_by_role("button", name="Templates", exact=True).click()
    page.get_by_role("button", name="Save current design as template").click()
    page.get_by_label("Template", exact=True).select_option(label="Royal Secret")
    page.get_by_role("button", name="Apply template").click()
    assert page.locator(".ip-stage").get_attribute("data-pattern") == "royal"
    page.get_by_role("button", name="Message", exact=True).click()
    assert page.get_by_label("Keyword", exact=True).input_value() == "PEAR"
    assert page.get_by_label("Original message", exact=True).input_value() == data["cipher"]["message"]
    page.get_by_role("button", name="Project", exact=True).click()
    data["title"] = '</script><script>globalThis.injected=true</script>'
    project_file.write_text(json.dumps(data))
    upload(page, "Import project JSON", project_file)
    page.locator(".ip-sheet img").wait_for()
    page.get_by_role("button", name="Completion", exact=True).click()
    page.get_by_role("button", name="Preview success screen", exact=True).click()
    page.get_by_text("Case cracked!").wait_for()
    page.get_by_role("button", name="Edit", exact=True).click()
    game_file = directory / "offline.html"
    page.get_by_role("button", name="Export game ↓", exact=True).click()
    download(page, "Download HTML", game_file)
    page.get_by_role("button", name="Close", exact=True).click()

    tablet = browser.new_context(viewport={"width": 768, "height": 1024}, has_touch=True, is_mobile=True)
    tablet.set_offline(True)
    game = tablet.new_page()
    game.set_default_timeout(7000)
    game.on("pageerror", lambda error: errors.append(str(error)))
    external = []
    game.on("request", lambda request: external.append(request.url) if request.url.startswith("http") else None)
    game.goto(game_file.as_uri())
    assert game.title() == data["title"]
    assert game.evaluate("typeof globalThis.injected") == "undefined"
    assert game.locator("img").first.evaluate("(img) => img.complete && img.naturalWidth > 0")
    assert game.evaluate("document.fonts.size") == 1
    game.locator("#ip-keyword").fill("WRONG")
    game.get_by_role("button", name="Check keyword").tap()
    game.get_by_text("Try another keyword.").wait_for()
    game.locator("#ip-keyword").fill("PEAR")
    game.get_by_role("button", name="Check keyword").tap()
    game.get_by_text("Keyword accepted.").wait_for()
    game.get_by_role("button", name="Next hint").tap()
    game.get_by_role("button", name="Next hint").tap()
    assert game.locator("[data-cell='4']").input_value() == "B"
    game.get_by_role("button", name="Check answer").tap()
    game.get_by_text("Complete the decoder grid first.").wait_for()
    grid = "PEARBCDFGHIKLMNOQSTUVWXYZ"
    for i, symbol in enumerate(grid):
        game.locator(f"[data-cell='{i}']").fill(symbol)
    game.get_by_role("button", name="Check answer").tap()
    game.get_by_text("Fill in the remaining letters.").wait_for()
    letters = game.locator(".ip-glyph")
    source = [c for c in data["cipher"]["message"].upper().replace("J", "I") if c in grid]
    for i, solution in enumerate(source):
        letters.nth(i).tap()
        game.locator("#ip-answer").fill("X" if i == 0 else solution)
        game.get_by_role("button", name="Apply letter").tap()
    game.get_by_role("button", name="Check answer").tap()
    assert game.locator(".ip-status").inner_text() == "Some letters need another look.", (
        game.locator(".ip-status").inner_text(), game.locator(".ip-progress").inner_text(),
        game.locator(".ip-glyph").all_inner_texts(), source
    )
    game.reload()
    assert game.locator(".ip-glyph").first.inner_text() == "X"
    assert game.locator("[data-cell='4']").input_value() == "B"
    game.get_by_text("One square in your decoder has been filled.").wait_for()
    game.locator(".ip-glyph").first.tap()
    game.locator("#ip-answer").fill(source[0])
    game.get_by_role("button", name="Apply letter").tap()
    game.get_by_role("button", name="Check answer").tap()
    game.get_by_text("Case cracked!").wait_for()
    game.reload()
    game.get_by_text("Case cracked!").wait_for()
    game.get_by_role("button", name="Restart puzzle").tap()
    assert game.locator("#ip-keyword").input_value() == ""
    wrapper = directory / "embed.html"
    wrapper.write_text('<iframe sandbox="allow-scripts" src="offline.html" title="Embedded puzzle"></iframe>')
    game.goto(wrapper.as_uri())
    embedded = game.frame_locator("iframe")
    embedded.locator("#ip-keyword").fill("PEAR")
    embedded.get_by_role("button", name="Check keyword").tap()
    embedded.get_by_text("Keyword accepted.").wait_for()
    assert not external, external
    assert not errors, errors
    check_embed(browser, game_file)
    print("PASS: editor uploads, undo/redo, JSON round trip, templates, safe export, offline tablet play, hints, validation, persistence, restart and sandboxed embedding")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser", help="Chromium executable (optional with Playwright Chromium)")
    parser.add_argument("--font", required=True, type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright, TemporaryDirectory() as folder:
        browser = playwright.chromium.launch(executable_path=args.browser)
        run(browser, args.font, Path(folder))
        browser.close()
