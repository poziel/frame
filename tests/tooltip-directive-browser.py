"""Run with the tooltip-buttons Vite fixture on port 1449."""

import os

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", args=["--no-proxy-server"])
    page = browser.new_page(viewport={"width": 900, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    base = os.environ.get("FRAME_TOOLTIP_TEST_URL", "http://127.0.0.1:1449")
    page.goto(f"{base}/directive.html")

    tip = page.get_by_role("tooltip")
    bubble = page.locator(".frame-tooltip:visible")
    expect(page.locator(".frame-overlays").get_by_role("tooltip")).to_have_text("Themed hint")
    page.keyboard.press("Escape")

    plain = page.locator("#plain")
    plain.focus()
    expect(tip).to_have_count(0)
    plain.hover()
    expect(tip).to_have_text("Plain hint")
    expect(bubble).to_have_attribute("data-side", "top")
    assert plain.get_attribute("aria-describedby").split() == [
        "existing-description", tip.get_attribute("id")
    ]
    page.keyboard.press("Escape")
    expect(tip).to_have_count(0)
    expect(plain).to_have_attribute("aria-describedby", "existing-description")

    focus = page.locator("#focus")
    focus.hover()
    page.wait_for_timeout(450)
    expect(tip).to_have_count(0)
    focus.focus()
    expect(bubble.locator("em")).to_have_text("HTML hint")
    expect(bubble.locator("img")).to_have_count(0)
    expect(bubble).to_have_attribute("data-side", "left")

    both = page.locator("#both")
    both.focus()
    both.hover()
    expect(bubble.locator("strong")).to_have_text("Markdown hint")
    expect(bubble).to_have_attribute("data-side", "bottom")
    expect(bubble.locator("kbd")).to_have_text("D")
    page.mouse.move(0, 0)
    page.wait_for_timeout(100)
    expect(tip).to_have_text("Markdown hint D")
    page.locator("#update").evaluate("element => element.click()")
    expect(tip).to_have_text("Updated hint D")
    page.locator("#update").focus()
    expect(tip).to_have_count(0)
    both.hover()
    expect(tip).to_have_text("Updated hint D")
    page.locator("#remove").evaluate("element => element.click()")
    expect(tip).to_have_count(0)

    page.locator("#literal").hover()
    expect(tip).to_have_text("Literal hint")
    expect(bubble).to_have_attribute("data-side", "top")
    literal_focus = page.locator("#literal-focus")
    literal_focus.hover()
    page.wait_for_timeout(450)
    expect(tip).to_have_count(0)
    literal_focus.focus()
    expect(bubble.locator("em")).to_have_text("Literal HTML")
    expect(bubble.locator("img")).to_have_count(0)
    expect(bubble).to_have_attribute("data-side", "left")

    literal_both = page.locator("#literal-both")
    literal_both.focus()
    literal_both.hover()
    expect(bubble.locator("strong")).to_have_text("Literal Markdown")
    expect(bubble).to_have_attribute("data-side", "bottom")
    page.locator("#literal-hover").focus()
    expect(tip).to_have_text("Literal Markdown")
    page.mouse.move(0, 0)
    expect(tip).to_have_count(0)
    page.wait_for_timeout(450)
    expect(tip).to_have_count(0)
    page.locator("#literal-hover").hover()
    expect(tip).to_have_text("Hover only")
    assert not errors, errors
    print("Tooltip directive and data tooltip browser checks passed.")
