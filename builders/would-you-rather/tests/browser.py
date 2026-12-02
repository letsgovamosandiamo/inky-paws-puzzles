"""Would You Rather? editor and real offline exports.

Run with Playwright and Chromium:
    python builders/would-you-rather/tests/browser.py [--browser /path/to/chromium]
"""
import argparse
import base64
import json
import re
from html import unescape
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = ((960, 540), (1280, 720), (800, 600), (600, 400), (375, 667))
PIPE = (
    r'''🎭 "Quote" | Pay €800 & wait \| today. | Choose <plan B>. | first\; phrase; l’été | Say "merci".'''
    "\n"
    " | Travel by train. | Take a bus. | on the move; in good time | "
)
BOX = """BOX 1: Rain or shine
A: Get caught in a storm.
B: Stay indoors.
YOU MUST USE: a silver lining; under the weather
CHALLENGE: Give a weather report.

BOX 2:
A: Cook dinner.
B: Wash the dishes.
YOU MUST USE: do your bit
BONUS: Invite a friend.
"""
LONG = "Choose an extraordinarily long route " * 18 + "</script><script>globalThis.injected=true</script>"


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def accept_dialog(page, control, accept=True):
    page.once("dialog", lambda dialog: dialog.accept() if accept else dialog.dismiss())
    control.click()


def download(page, name, path):
    with page.expect_download() as result:
        button(page, name).click()
    result.value.save_as(path)
    return path.read_text()


def play(game, shuffled=False):
    root = game.locator(".rather-game")
    first, last = ("Rain or shine", "Choose a dilemma") if shuffled else ('🎭 "Quote"', None)
    expect(root.locator("h2")).to_have_text(first)
    expect(root.locator(".rather-count")).to_have_text("Card 1 of 4")
    choice_a, choice_b = root.locator(".rather-choice").all()
    expect(choice_a).to_have_attribute("aria-pressed", "false")
    button(root, "Reveal Expressions").click()
    expect(root.get_by_role("heading", name="You must use")).to_be_visible()
    expect(root.locator("#rather-expressions li")).to_have_count(2)
    expect(root.locator("#rather-bonus-challenge")).to_be_hidden()
    button(root, "Reveal Bonus Challenge").click()
    expect(root.locator("#rather-bonus-challenge")).to_be_visible()
    expect(root.locator("#rather-expressions")).to_be_visible()
    button(root, "Hide Expressions").click()
    expect(root.locator("#rather-expressions")).to_be_hidden()
    expect(root.locator("#rather-bonus-challenge")).to_be_visible()
    button(root, "Hide Bonus Challenge").click()
    choice_a.focus()
    choice_a.press("Space")
    expect(choice_a).to_have_attribute("aria-pressed", "true")
    choice_b.click()
    expect(choice_a).to_have_attribute("aria-pressed", "false")
    expect(choice_b).to_have_attribute("aria-pressed", "true")
    button(root, "Reveal Expressions").click()
    button(root, "Next").click()
    expect(root.locator(".rather-count")).to_have_text("Card 2 of 4")
    expect(choice_b).to_have_attribute("aria-pressed", "false")
    expect(root.locator("#rather-expressions")).to_be_hidden()
    button(root, "Previous").click()
    expect(root.locator("h2")).to_have_text(first)
    button(root, "Random Card").click()
    expect(root.locator(".rather-count")).to_have_text("Card 3 of 4" if shuffled else "Card 2 of 4")
    if not shuffled:
        button(root, "Next").click()
    button(root, "Next").click()
    expect(button(root, "Next")).to_be_disabled()
    if last:
        expect(root.locator("h2")).to_have_text(last)
    button(root, "Restart Game").click()
    expect(root.locator("h2")).to_have_text(first)
    expect(button(root, "Previous")).to_be_disabled()


def edit_and_export(browser, folder):
    context = browser.new_context(offline=True, viewport={"width": 1150, "height": 900})
    context.add_init_script("Math.random = () => 0.4")
    page = context.new_page()
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "index.html").as_uri())
    speaking = page.get_by_role("region", name="Speaking & Discussion Games")
    expect(speaking.get_by_role("heading", name="Would You Rather? Builder")).to_be_visible()
    speaking.get_by_role("link", name="Open builder").click()
    expect(page.locator(".rather-count")).to_have_text("Card 1 of 12")
    expect(page.locator(".rather-header")).to_contain_text("Demonstration deck")
    button(page, "Bulk Import").click()
    bulk = page.get_by_label("Paste cards or import TXT")
    bulk.fill("broken\n" + PIPE)
    button(page, "Parse & Preview").click()
    expect(page.locator("#parsed")).to_contain_text("Line 1")
    expect(button(page, "Replace Cards")).to_be_disabled()
    bulk.fill(PIPE)
    button(page, "Parse & Preview").click()
    expect(page.locator("#parsed")).to_contain_text("2 cards parsed")
    expect(page.locator("#parsed")).to_contain_text("first; phrase · l’été")
    accept_dialog(page, button(page, "Replace Cards"), False)
    expect(page.locator(".rather-count")).to_have_text("Card 1 of 12")
    accept_dialog(page, button(page, "Replace Cards"))
    expect(page.locator("#card-count")).to_have_text("(2)")
    expect(page.locator(".rather-choice").first).to_contain_text("Pay €800 & wait | today.")
    button(page, "Bulk Import").click()
    with page.expect_file_chooser() as upload:
        button(page, "Import Cards from TXT").click()
    upload.value.set_files({"name": "wordwall.txt", "mimeType": "text/plain", "buffer": BOX.encode()})
    expect(page.locator("#parsed")).to_contain_text("2 cards parsed")
    expect(page.locator("#parsed")).to_contain_text("Give a weather report.")
    button(page, "Append Cards").click()
    expect(page.locator("#card-count")).to_have_text("(4)")
    button(page, "Add Card").click()
    expect(page.locator("#card-count")).to_have_text("(5)")
    accept_dialog(page, button(page, "Delete Card"))
    button(page, "Duplicate Card").click()
    expect(page.locator("#card-count")).to_have_text("(5)")
    accept_dialog(page, button(page, "Delete Card"))
    page.locator("#card-order button").nth(2).click()
    button(page, "Move Up").click()
    expect(page.locator("#card-order button").nth(1)).to_have_text("Rain or shine")
    button(page, "Move Down").click()
    expect(page.locator("#card-order button").nth(2)).to_have_text("Rain or shine")
    page.locator("#card-order button").nth(2).drag_to(page.locator("#card-order li").nth(1))
    expect(page.locator("#card-order button").nth(1)).to_have_text("Rain or shine")
    button(page, "Move Down").click()
    page.locator("#card-order button").first.click()
    page.get_by_label("Choice A", exact=True).fill(LONG)
    expect(page.locator(".rather-choice").first).to_contain_text(LONG)
    button(page, "Preview Card").click()
    expect(page.locator(".rather-stage h2")).to_have_text('🎭 "Quote"')
    button(page, "Game Settings").click()
    page.get_by_label("Game title").fill("Dilemmas 🎭 & <class>")
    page.get_by_label("Include Random Card button").check()
    page.get_by_label("Show bonus challenge immediately").check()
    expect(page.locator("#rather-bonus-challenge")).to_be_visible()
    expect(page.locator("#rather-expressions")).to_be_hidden()
    page.get_by_label("Show expressions immediately").check()
    expect(page.locator("#rather-expressions")).to_be_visible()
    page.get_by_label("Show card numbers").uncheck()
    expect(page.locator(".rather-count")).to_have_count(0)
    page.get_by_label("Show card numbers").check()
    page.get_by_label("Show expressions immediately").uncheck()
    page.get_by_label("Show bonus challenge immediately").uncheck()
    page.get_by_label("Shuffle cards on start and restart").check()
    play(page, shuffled=True)
    page.get_by_label("Shuffle cards on start and restart").uncheck()
    page.get_by_label("Colour theme").select_option("midnight")
    page.get_by_label("Font preset").select_option("classic")
    button(page, "Save & Export").click()
    button(page, "Save Project").click()
    page.reload()
    expect(page.get_by_label("Game title")).to_have_value("Dilemmas 🎭 & <class>")
    expect(page.get_by_label("Colour theme")).to_have_value("midnight")
    button(page, "Save & Export").click()
    data = folder / "project.json"
    project = json.loads(download(page, "Export Project", data))
    assert project["cards"][0]["a"] == LONG
    exported = download(page, "Export Cards as TXT", folder / "cards.txt")
    assert r"first\; phrase" in exported
    button(page, "Copy All Cards").click()
    expect(page.locator("#status")).to_contain_text(re.compile("Cards (copied|selected)"))
    button(page, "Duplicate Project").click()
    expect(page.locator(".rather-header h1")).to_contain_text("(copy)")
    accept_dialog(page, button(page, "Load Project"))
    expect(page.locator(".rather-header h1")).to_have_text(project["settings"]["title"])
    button(page, "Edit Cards").click()
    accept_dialog(page, button(page, "Clear All Cards"))
    expect(page.locator("#card-count")).to_have_text("(0)")
    button(page, "Copy self-contained iframe").click()
    expect(page.locator("#embed-status")).to_contain_text("Add at least one card.")
    button(page, "Close").click()
    button(page, "Save & Export").click()
    accept_dialog(page, button(page, "Restore Example Game"))
    expect(page.locator(".rather-count")).to_have_text("Card 1 of 12")
    page.once("dialog", lambda dialog: dialog.accept())
    with page.expect_file_chooser() as upload:
        button(page, "Import Project").click()
    upload.value.set_files(data)
    expect(page.locator(".rather-header h1")).to_have_text(project["settings"]["title"])
    button(page, "Copy self-contained iframe").click()
    dialog = page.get_by_role("dialog")
    markup = dialog.get_by_role("textbox", name="Iframe code").input_value()
    assert "srcdoc=" in markup and " src=" not in markup
    assert "sandbox=" in markup
    assert int(dialog.locator("#embed-size").inner_text().split()[0].replace(",", "")) == len(markup.encode())
    assert download(page, "Download iframe code (.txt)", folder / "iframe.txt") == markup
    button(dialog, "Copy self-contained iframe").click()
    expect(dialog.locator("#embed-status")).to_contain_text(re.compile("Iframe code (copied|selected)"))
    button(dialog, "Preview iframe").click()
    expect(page.frame_locator("#embed-frame iframe").locator('#puzzle[data-ready="true"]')).to_be_attached()
    html = folder / "game.html"
    download(page, "Download HTML", html)
    payload = re.search(r'atob\("([A-Za-z0-9+/=]+)"\)', unescape(markup))[1]
    source = base64.b64decode(payload).decode()
    assert json.dumps(project, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c").replace(">", r"\u003e").replace("&", r"\u0026") in source
    assert not errors, errors
    context.close()
    return html, markup


def matrix(browser, folder, html, markup):
    context = browser.new_context(offline=True, has_touch=True)
    context.add_init_script("Math.random = () => 0")
    page = context.new_page()
    page.set_default_timeout(6000)
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: external.append(req.url) if req.url.startswith(("http:", "https:")) else None)
    wrapper = folder / "wrapper.html"
    wrapper.write_text('<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>' + markup)
    page.goto(wrapper.as_uri())
    iframe = page.locator("iframe")
    for path, game in ((wrapper, page.frame_locator("iframe")), (html, page)):
        if path == html:
            page.goto(path.as_uri())
        for width, height in SIZES:
            page.set_viewport_size({"width": width, "height": height})
            if path == wrapper:
                iframe.evaluate("(frame, size) => {frame.width = size[0]; frame.height = size[1]}", [width, height])
            expect(game.locator('#puzzle[data-ready="true"]')).to_be_attached()
            expect(game.locator("#puzzle-loading")).to_have_count(0)
            assert game.locator("body").evaluate("() => [innerWidth, innerHeight]") == [width, height]
            assert game.locator("body").evaluate("() => document.documentElement.scrollWidth <= innerWidth")
            assert game.locator("body").evaluate("() => typeof globalThis.injected") == "undefined"
            expect(game.locator(".rather-header h1")).to_have_text("Dilemmas 🎭 & <class>")
            expect(game.locator(".rather-choice").first).to_contain_text(LONG)
            play(game)
            print(f"PASS Would You Rather? {width}×{height} {path.name}")
    broken = folder / "broken.html"
    broken.write_text(markup.replace("atob(&quot;", "atob(&quot;!", 1))
    page.goto(broken.as_uri())
    expect(page.frame_locator("iframe").get_by_role("alert")).to_contain_text("could not start")
    assert not external, external
    assert not errors, errors
    context.close()


def design_game(browser, folder):
    context = browser.new_context(offline=True, viewport={"width": 1280, "height": 900})
    page = context.new_page()
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: external.append(request.url) if request.url.startswith(("http:", "https:")) else None)
    page.goto((ROOT / "builders/would-you-rather/index.html").as_uri())
    button(page, "Design").click()
    game = page.locator(".rather-game")
    png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xbp8AAAAASUVORK5CYII=")
    data = "data:image/png;base64," + base64.b64encode(png).decode()

    def upload(name, content):
        page.get_by_label(name, exact=True).set_input_files(
            {"name": "background.png", "mimeType": "image/png", "buffer": content})
        expect(page.locator("#status")).to_contain_text("image embedded.")

    # Decodable image with trailing bytes exercises the size warning without a large fixture file.
    upload("Page background image", png + b" " * 900_000)
    expect(page.locator("#design-warning")).to_contain_text("large embed")
    button(page, "Remove page background image").click()
    upload("Page background image", png)
    expect(game).to_have_attribute("style", re.compile(re.escape(data)))
    page.get_by_label("Resize this upload", exact=False).nth(1).check()
    upload("Main game container image", png)
    expect(game).to_have_attribute("style", re.compile("data:image/webp"))
    button(page, "Reveal Expressions").click()
    button(page, "Cards A/B").click()
    page.locator("#design-a-color").fill("#7a2345")
    page.locator("#design-b-color").fill("#24566a")
    assert game.locator(".rather-choice").last.evaluate("(e) => getComputedStyle(e, '::before').backgroundColor") != game.locator(".rather-choice").first.evaluate("(e) => getComputedStyle(e, '::before').backgroundColor")
    page.get_by_label("Link A/B Styles").check()
    page.locator("#design-a-color").fill("#343568")
    expect(page.locator("#design-b-color")).to_have_value("#343568")
    page.get_by_label("Link A/B Styles").uncheck()
    page.locator("#design-b-color").fill("#24566a")
    button(page, "Typography").click()
    page.locator("#design-title-family").select_option("typewriter")
    assert "Courier New" in game.locator("h1").evaluate("(e) => getComputedStyle(e).fontFamily")
    assert game.locator("#rather-expressions").is_visible()
    button(page, "Layout").click()
    page.locator("#design-layout-arrangement").select_option("stack")
    page.locator("#design-layout-density").select_option("compact")
    button(page, "Buttons").click()
    page.locator("#design-buttons-placement").select_option("top")
    assert game.locator(".rather-navigation").evaluate("(nav) => nav.nextElementSibling.matches('.rather-choices')")
    button(page, "Themes").click()
    assert page.locator("#design-preset").locator("option").count() == 6
    button(page, "Save Custom Theme").click()
    page.locator("#design-preset").select_option("Winter Wonderland")
    accept_dialog(page, button(page, "Apply Preset"))
    assert "Palatino" in game.locator("h1").evaluate("(e) => getComputedStyle(e).fontFamily")
    button(page, "Reset Theme to Default").click()
    assert "data:image/" not in game.get_attribute("style")
    button(page, "Load Custom Theme").click()
    expect(game).to_have_attribute("style", re.compile(re.escape(data)))
    expect(game.locator("h2")).to_have_text("The Hotel from Hell")
    button(page, "Save & Export").click()
    saved = folder / "design.json"
    project = json.loads(download(page,"Export Project",saved))
    assert project["design"]["background"]["image"] == data
    assert project["design"]["background"]["container"].startswith("data:image/webp")
    accept_dialog(page,button(page,"Restore Example Game"))
    page.once("dialog",lambda dialog: dialog.accept())
    with page.expect_file_chooser() as chooser:
        button(page,"Import Project").click()
    chooser.value.set_files(saved)
    expect(game).to_have_attribute("style", re.compile(re.escape(data)))
    button(page,"Copy self-contained iframe").click()
    markup = page.locator("#embed-code").input_value()
    payload = re.search(r'atob\("([A-Za-z0-9+/=]+)"\)', unescape(markup))[1]
    source = base64.b64decode(payload).decode()
    assert data in source and project["design"]["background"]["container"] in source
    wrapper = folder / "design-iframe.html"
    wrapper.write_text('<style>body{margin:0}</style>' + markup)
    standalone = folder / "design.html"
    download(page,"Download HTML",standalone)
    page.goto(wrapper.as_uri())
    for path in (wrapper, standalone):
        if path == standalone:
            page.goto(path.as_uri())
        scope = page.frame_locator("iframe") if path == wrapper else page
        for width,height in SIZES:
            page.set_viewport_size({"width":width,"height":height})
            if path == wrapper:
                page.locator("iframe").evaluate("(e, size) => {e.width=size[0];e.height=size[1]}",[width,height])
            expect(scope.locator('#puzzle[data-ready="true"]')).to_be_attached()
            assert scope.locator("body").evaluate("() => document.documentElement.scrollWidth <= innerWidth")
            themed = scope.locator(".rather-game")
            expect(themed).to_have_attribute("data-arrangement","stack")
            assert "Courier New" in themed.locator("h1").evaluate("(e) => getComputedStyle(e).fontFamily")
            assert data in themed.evaluate("(e) => getComputedStyle(e, '::before').backgroundImage")
            button(themed,"Reveal Expressions").click()
            button(themed,"Reveal Bonus Challenge").click()
            expect(themed.locator("#rather-expressions")).to_be_visible()
            expect(themed.locator("#rather-bonus-challenge")).to_be_visible()
            button(themed,"Restart Game").click()
            print(f"PASS custom design {width}×{height} {path.name}")
    assert not errors, errors
    assert not external, external
    context.close()


def run_suite(browser, directory):
    matrix(browser, directory, *edit_and_export(browser, directory))
    design_game(browser, directory)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--browser")
    args = parser.parse_args()
    with sync_playwright() as playwright, TemporaryDirectory() as temporary:
        browser = playwright.chromium.launch(executable_path=args.browser)
        folder = Path(temporary)
        run_suite(browser, folder)
        browser.close()
