"""Verify the editor and standalone game with Playwright Chromium."""
import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EDITOR = "https://editor.example.test"
GAME = "https://game.example.test/snow.html?room=1&clue=2"
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO"
    "+Xbp8AAAAASUVORK5CYII="
)


def tab(page, name):
    page.locator("#tabs").get_by_role("button", name=name, exact=True).click()


def fill(page, name, value):
    control = page.get_by_label(name, exact=True)
    control.fill(value)
    control.press("Tab")


def download(page, label, target):
    with page.expect_download() as downloaded:
        page.get_by_role("button", name=label, exact=True).click()
    downloaded.value.save_as(target)


def edit_and_export(browser, directory, font):
    context = browser.new_context(viewport={"width": 1440, "height": 1000}, permissions=["clipboard-read", "clipboard-write"])
    context.route(EDITOR + "/**", lambda route: route.fulfill(path=ROOT / route.request.url.removeprefix(EDITOR + "/")))
    page = context.new_page()
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(EDITOR + "/index.html")
    assert "unique solution" in page.locator("#validation").inner_text()
    expect(page.locator("#stage .equation")).to_have_count(3)
    tab(page, "Equations")
    page.get_by_text("Generate Equations", exact=True).click()
    page.get_by_role("button", name="Generate equations", exact=True).click()
    expect(page.locator("#status")).to_have_text("Generated and verified the equations.")
    expect(page.locator("#stage .equation")).to_have_count(5)
    tab(page, "Project")
    page.get_by_role("button", name="Christmas demo", exact=True).click()

    tab(page, "Symbols")
    page.get_by_label("Replace symbol image", exact=True).first.set_input_files(
        {"name": "gift.png", "mimeType": "image/png", "buffer": PNG}
    )
    expect(page.locator("#panel img")).to_have_count(1)
    value = page.get_by_label("Integer value", exact=True).first
    value.fill("0")
    value.press("Tab")
    expect(page.locator("#validation")).to_contain_text("Result differs")
    tab(page, "Equations")
    for i, result in enumerate(["0", "-4"]):
        field = page.get_by_label("Equals", exact=True).nth(i)
        field.fill(result)
        field.press("Tab")
    expect(page.locator("#validation")).to_have_text("Visible equations have a unique solution.")

    tab(page, "Final Challenge")
    page.get_by_label("Challenge type", exact=True).select_option("phone")
    expect(page.locator("#code-preview")).to_have_text("0434")
    fill(page, "Continue URL", "https://view.genially.com/example")
    tab(page, "Gameplay")
    page.get_by_label("Player input", exact=True).select_option("direct")

    tab(page, "Design")
    page.get_by_label("Upload font", exact=True).set_input_files(font)
    expect(page.locator("#font-sample")).to_have_css("font-family", "SymbolMathSample, sans-serif")
    title = page.locator("#stage .layer.title")
    title.scroll_into_view_if_needed()
    bounds = title.bounding_box()
    assert bounds
    x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 12, y + 5, steps=5)
    page.mouse.up()
    assert float(page.get_by_label("Left (%)", exact=True).input_value()) > 5
    fill(page, "Rotation (degrees)", "4")
    expect(title).to_have_css("transform", "matrix(0.997564, 0.0697565, -0.0697565, 0.997564, 0, 0)")

    page.locator("#device").select_option("mobile")
    page.get_by_role("button", name="Play mode", exact=True).click()
    expect(page.locator("#stage .responsive")).to_be_visible()
    expect(page.locator("#stage .challenge")).to_be_visible()
    page.get_by_role("button", name="Edit mode", exact=True).click()
    page.locator("#device").select_option("desktop")

    tab(page, "Project")
    page.locator("#save").click()
    expect(page.locator("#status")).to_have_text("Project saved in this browser.")
    data_file = directory / "project.json"
    download(page, "Export Project JSON", data_file)
    data = json.loads(data_file.read_text())
    assert data["version"] == 1 and data["symbols"][0]["value"] == 0
    assert data["symbols"][0]["image"].startswith("data:image/png;base64,")
    assert data["design"]["fonts"][0]["data"].startswith("data:font/")
    assert data["design"]["layers"][2]["rotation"] == 4
    page.get_by_role("button", name="New project", exact=True).click()
    page.get_by_label("Saved projects", exact=True).select_option("The Midnight Delivery")
    page.get_by_role("button", name="Load project", exact=True).click()
    expect(page.locator("#status")).to_have_text("Saved project loaded.")
    page.get_by_label("Import Project JSON", exact=True).set_input_files(
        {"name": "broken.json", "mimeType": "application/json", "buffer": b'{"version":99}'}
    )
    expect(page.locator("#status")).to_contain_text("version 1")
    page.get_by_label("Import Project JSON", exact=True).set_input_files(data_file)
    expect(page.locator("#status")).to_have_text("Project imported.")
    page.locator("#export-tab").click()
    game_file = directory / "snow.html"
    download(page, "Download HTML", game_file)
    assert game_file.exists()
    context.route("https://game.example.test/**", lambda route: route.fulfill(path=game_file, content_type="text/html"))
    url = page.get_by_label("Published game URL", exact=True)
    url.fill("javascript:alert(1)")
    expect(page.get_by_role("button", name="Copy iframe code")).to_be_disabled()
    url.fill(GAME)
    embed = page.get_by_label("Iframe code", exact=True).input_value()
    assert 'width="960"' in embed and 'height="540"' in embed and "room=1&amp;clue=2" in embed
    page.get_by_role("button", name="Copy iframe code").click()
    expect(page.locator("#status")).to_have_text("Iframe code copied.")
    assert page.evaluate("navigator.clipboard.readText()") == embed
    page.get_by_role("button", name="Preview embed").click()
    expect(page.frame_locator("#embed-preview iframe").get_by_label("Telephone number", exact=True)).to_be_visible()
    assert not errors, errors
    context.close()
    return game_file


def play_offline(browser, game_file, width):
    context = browser.new_context(viewport={"width":width,"height":900}, offline=True, has_touch=True, is_mobile=True)
    page = context.new_page()
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(game_file.as_uri())
    game = page.locator("#game")
    expect(game.locator(".equation")).to_have_count(3)
    expect(game.locator(".equation img").first).to_be_visible()
    assert game.locator(".equation img").first.evaluate("(image) => image.decode().then(() => image.naturalWidth)") == 1
    page.wait_for_function("[...document.fonts].some(f => f.status === 'loaded')")
    expect(game.get_by_text("0434", exact=True)).to_have_count(0)
    game.get_by_role("button", name="Enter Present value from equation 1").tap()
    guess = game.get_by_label("Present value", exact=True)
    guess.fill("2")
    game.get_by_role("button", name="Check Present", exact=True).tap()
    expect(game.locator("#player-status")).to_have_text("Try another value for Present.")
    guess.fill("0")
    game.get_by_role("button", name="Check Present", exact=True).tap()
    expect(game.locator("#player-status")).to_have_text("Present is correct.")
    game.get_by_role("button", name="Get a hint", exact=True).tap()
    expect(game.get_by_text("Start with the first equation.", exact=True)).to_be_visible()
    code = game.get_by_label("Telephone number", exact=True)
    code.fill("434")
    game.get_by_role("button", name="Submit answer").tap()
    expect(game.locator("#player-status")).to_contain_text("did not unlock")
    code.fill("0434")
    game.get_by_role("button", name="Submit answer").tap()
    expect(game.get_by_role("heading", name="Delivery saved!")).to_be_visible()
    expect(game.get_by_text("0434", exact=True)).to_be_visible()
    expect(game.get_by_role("link", name="Continue")).to_have_attribute("href","https://view.genially.com/example")
    game.get_by_role("button", name="Play again").tap()
    expect(code).to_have_value("")
    assert not errors, errors
    context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--font", required=True, type=Path)
    parser.add_argument("--chromium")
    args = parser.parse_args()
    with sync_playwright() as playwright, TemporaryDirectory() as directory:
        browser = playwright.chromium.launch(executable_path=args.chromium)
        game = edit_and_export(browser, Path(directory), args.font)
        for width in (390, 820):
            play_offline(browser, game, width)
        browser.close()
    print("Editor, embedded preview, and standalone offline phone gameplay passed on mobile and tablet.")


if __name__ == "__main__":
    main()
