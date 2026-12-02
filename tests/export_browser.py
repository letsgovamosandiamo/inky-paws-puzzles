"""Shared checks for the actual exports generated through every builder's UI."""
import argparse
import importlib.util
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZES = ((960, 540), (1280, 720), (800, 600), (600, 400), (375, 667))


def capture(page):
    code = page.get_by_role("textbox", name="Iframe code")
    copy = page.get_by_role("button", name="Copy iframe", exact=True)
    width = page.get_by_label("Width (px)")
    width.fill("0")
    expect(copy).to_be_disabled()
    width.fill("960")
    markup = code.input_value()
    assert 'width="960"' in markup and 'height="540"' in markup
    assert 'srcdoc="' in markup and ' src=' not in markup
    assert int(page.locator("#embed-size").inner_text().split()[0].replace(",", "")) == len(markup.encode())
    copy.click()
    expect(page.locator("#embed-status")).to_have_text(
        "Iframe code copied." if page.url.startswith("https:")
        else "Iframe code selected. Press Ctrl+C or Command+C to copy."
    )
    if page.locator("#embed-status").inner_text() == "Iframe code copied.":
        assert page.evaluate("navigator.clipboard.readText()") == markup
    page.get_by_role("button", name="Preview iframe", exact=True).click()
    expect(page.frame_locator("#embed-frame iframe").locator('#puzzle[data-ready="true"]')).to_be_attached()
    return markup


def assets(game):
    game.locator("img").first.wait_for()
    for image in game.locator("img").all():
        assert image.evaluate("(image) => image.decode().then(() => image.naturalWidth > 0)")
        assert image.evaluate("""image => {
          const {width, height} = image.getBoundingClientRect();
          const boxRatio = width / height;
          const imageRatio = image.naturalWidth / image.naturalHeight;
          return ['contain','scale-down'].includes(getComputedStyle(image).objectFit)
            || Math.abs(boxRatio / imageRatio - 1) < .05;
        }""")
    game.locator("body").evaluate("() => document.fonts.ready.then(() => null)")
    assert game.locator("body").evaluate("() => [...document.fonts].some(font => font.status === 'loaded')")


def reachable(control):
    control.scroll_into_view_if_needed()
    assert control.evaluate("""node => {
      const box = node.getBoundingClientRect();
      const x = box.left + box.width / 2, y = box.top + box.height / 2;
      const root = node.getRootNode();
      const hit = root.elementFromPoint(x,y);
      return !!hit && node.contains(hit);
    }""")


def layout(game, kind):
    expect(game.locator('#puzzle[data-ready="true"]')).to_be_attached()
    expect(game.locator("#puzzle-loading")).to_have_count(0)
    assert game.locator("main").evaluate("(node) => node.offsetTop") == 0
    assert game.locator("body").evaluate("() => document.documentElement.scrollWidth <= innerWidth")
    if kind == "keyword-cipher":
        expect(game.locator(".ip-cell")).to_have_count(36)
        assert game.locator(".ip-cell").first.evaluate("node => node.clientHeight >= 18 && node.clientWidth >= 18")
        for selector in (".ip-glyph", "[data-part=upper]", "[data-part=lower]", "#ip-keyword", "#ip-answer"):
            reachable(game.locator(selector).last)
    else:
        expect(game.locator(".equation")).to_have_count(3)
        reachable(game.locator(".equation button").last)
        reachable(game.get_by_label("Telephone number", exact=True))


def solve_cipher(game, data):
    upper = game.locator("[data-part=upper]")
    lower = game.locator("[data-part=lower]")
    def read_slots(slots):
        return slots.evaluate_all("slots => slots.map(slot => slot.value ?? slot.textContent)")

    game.locator("#ip-keyword").fill("НЕТ")
    game.get_by_role("button", name="Check keyword").click()
    expect(game.locator(".ip-status")).to_have_text("Try another keyword.")
    assert read_slots(upper) == read_slots(lower) == [""] * upper.count()
    game.locator("#ip-keyword").fill(data["cipher"]["keyword"])
    game.get_by_role("button", name="Check keyword").click()
    expect(game.locator(".ip-status")).to_have_text("Keyword accepted.")
    grid = data["cipher"]["manualOrder"]
    assert read_slots(upper) == list(grid)
    assert read_slots(lower) == list(reversed(grid))
    expect(game.locator(".ip-progress")).to_contain_text(f"{2 * len(grid)} / {2 * len(grid)} grid letters filled")
    expect(game.get_by_role("button", name="Reveal complete grid (hint)")).to_have_count(0)
    upper.first.evaluate("cell => cell.dataset.alreadyFilled = 'true'")
    game.get_by_role("button", name="Check keyword").click()
    expect(upper.first).to_have_attribute("data-already-filled", "true")
    assert read_slots(upper) == list(grid)
    source = [letter for letter in data["cipher"]["message"].upper() if letter in grid]
    glyphs = game.locator(".ip-glyph")
    for i, solution in enumerate(source[:2]):
        glyphs.nth(i).click()
        expect(glyphs.nth(i)).to_have_attribute("aria-pressed", "true")
        expect(game.locator(".ip-cell.ip-matched")).to_have_count(2)
        game.locator("#ip-answer").fill(solution)
        game.locator("#ip-answer").press("Enter")
        expect(glyphs.nth(i + 2)).to_have_text(solution)
    game.get_by_role("button", name="Check answer").click()
    expect(game.get_by_text("Case cracked!")).to_be_visible()
    game.get_by_role("button", name="Restart puzzle").click()
    expect(game.locator("#ip-keyword")).to_have_value("")
    assert read_slots(upper) == read_slots(lower) == [""] * len(grid)
    expect(game.locator(".ip-progress")).to_contain_text(f"0 / {2 * len(grid)} grid letters filled")


def solve_maths(game, _data):
    game.get_by_role("button", name="Enter Present value from equation 1").tap()
    game.get_by_label("Present value", exact=True).fill("0")
    game.get_by_role("button", name="Check Present").tap()
    expect(game.locator("#player-status")).to_have_text("Present is correct.")
    code = game.get_by_label("Telephone number", exact=True)
    code.fill("0434")
    game.get_by_role("button", name="Submit answer").tap()
    expect(game.get_by_role("heading", name="Delivery saved!")).to_be_visible()
    expect(game.get_by_text("0434", exact=True)).to_be_visible()
    game.get_by_role("button", name="Play again").tap()
    expect(code).to_have_value("")
    if game.locator(".game").evaluate("node => !node.classList.contains('responsive')"):
        assert game.locator("body").evaluate("() => document.documentElement.scrollHeight <= innerHeight")


def matrix(browser, kind, path, markup, data, solve):
    context = browser.new_context(offline=True, has_touch=True)
    page = context.new_page()
    page.set_default_timeout(6000)
    external, errors = [], []
    page.on("request", lambda request: external.append(request.url) if request.url.startswith("http") else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    wrapper = path.with_name("iframe.html")
    wrapper.write_text('<!doctype html><meta charset="utf-8"><style>body{margin:0}</style>' + markup)
    page.goto(wrapper.as_uri())
    iframe = page.locator("iframe")
    game = page.frame_locator("iframe")
    for width, height in SIZES:
        page.set_viewport_size({"width":width, "height":height})
        iframe.evaluate("(node, size) => {node.width = size[0]; node.height = size[1]}", [width, height])
        assert game.locator("body").evaluate("() => [innerWidth, innerHeight]") == [width, height]
        layout(game, kind)
        assets(game)
        assert any(char in game.locator("body").evaluate("() => document.title") for char in ("🎄", "❄️"))
        solve(game, data)
        print(f"PASS {kind} {width}×{height} iframe, resized in place")
    page.goto(path.as_uri())
    for width, height in SIZES:
        page.set_viewport_size({"width":width, "height":height})
        layout(page, kind)
        assets(page)
        solve(page, data)
        print(f"PASS {kind} {width}×{height} standalone")
    assert not external, external
    assert not errors, errors
    context.close()


def failure(browser, directory, markup):
    context = browser.new_context(offline=True)
    page = context.new_page()
    broken = directory / "broken.html"
    broken.write_text(markup.replace("atob(&quot;", "atob(&quot;!", 1))
    page.goto(broken.as_uri())
    game = page.frame_locator("iframe")
    expect(game.get_by_role("alert")).to_contain_text("This puzzle could not start.")
    expect(game.get_by_text("Loading puzzle…")).to_have_count(0)
    context.close()


def load_builder(kind):
    spec = importlib.util.spec_from_file_location(kind, ROOT / kind / "tests/browser.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--font", required=True, type=Path)
    parser.add_argument("--browser")
    args = parser.parse_args()
    builders = {
        "keyword-cipher": ("run", solve_cipher),
        "symbol-maths": ("edit_and_export", solve_maths),
        "builders/would-you-rather": ("run_suite", None),
    }
    entries = [*ROOT.glob("*/index.html"), *ROOT.glob("builders/*/index.html")]
    listed = {link.parent.relative_to(ROOT).as_posix() for link in entries if "PuzzleExport.connect" in
              "".join(script.read_text() for script in (link.parent / "js").glob("*.js"))}
    catalog = (ROOT / "index.html").read_text()
    linked = {entry.parent.relative_to(ROOT).as_posix() for entry in entries
              if entry.relative_to(ROOT).as_posix() in catalog}
    assert listed == linked == builders.keys(), "Each listed builder must use shared export and register a fixture."
    with sync_playwright() as playwright, TemporaryDirectory() as folder:
        browser = playwright.chromium.launch(executable_path=args.browser)
        for kind, (fixture, solve) in builders.items():
            directory = Path(folder) / kind
            directory.mkdir(parents=True)
            module = load_builder(kind)
            export = getattr(module, fixture)
            if solve is None:
                export(browser, directory)
                continue
            results = export(browser, args.font, directory) if kind == "keyword-cipher" else export(browser, directory, args.font)
            failure(browser, directory, results[1])
            matrix(browser, kind, *results, solve)
            if kind == "symbol-maths":
                for width in (390, 820):
                    module.play_offline(browser, results[0], width)
        browser.close()
