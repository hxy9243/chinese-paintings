// Run after the gallery build. Pass optional painting slugs to test a subset.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
const dist = path.resolve(
  process.env.GALLERY_DIST ??
    fileURLToPath(new URL("../dist/", import.meta.url)),
);
const paintings =
  process.argv.length > 2 ? process.argv.slice(2) : ["qingming"];
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const id of paintings) {
    const errors = [];
    const page = await browser.newPage({
      viewport: { width: 960, height: 550 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(240000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://fonts.googleapis.com/**", (r) =>
      r.fulfill({ contentType: "text/css", body: "" }),
    );
    await page.route("http://gallery.test/**", (r) => {
      const url = new URL(r.request().url());
      const file = path.resolve(
        dist,
        "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""),
      );
      assert(file.startsWith(dist + path.sep));
      return r.fulfill({ path: file });
    });
    await page.goto(
      "http://gallery.test/" +
        id +
        "/" +
        (id === "thousand-miles" ? "?capture=1" : ""),
      { waitUntil: "domcontentloaded" },
    );
    const el = (s) => page.locator(s);
    await el("#controls:enabled").waitFor();
    if (id === "qingming")
      await el(".study-canvas canvas[data-frames]").waitFor();
    assert.deepEqual(
      await el(".gallery-bar button").evaluateAll((bs) => bs.map((b) => b.id)),
      ["sound", "color", "flights", "save", "controls", "collapse"],
    );
    await el("#flights").click();
    assert.ok((await el(".gallery-tours button").count()) >= 2);
    await el("#controls").click();
    assert(!(await el("#gallery-views").isVisible()));
    assert(await el("#settings").isVisible());
    await page.keyboard.press("Escape");
    assert(!(await el("#settings").isVisible()));
    await el("#collapse").click();
    assert(await el("#restore").isVisible());
    await el("#restore").click();
    await el("#color").click();
    if (id === "qingming") {
      assert.equal(await el(".gallery-swatch").count(), 7);
      assert.equal(
        await el(".gallery-swatch[aria-pressed=true]").textContent(),
        "Baimiao on silk",
      );
      await el("[data-color=mono]").click();
      assert(!(await el("#gallery-colors").isVisible()));
    } else
      assert.equal(await el("#color").getAttribute("aria-pressed"), "false");
    assert(
      await page.evaluate(() => !!document.querySelector("html.gallery-mono")),
    );
    if (id.startsWith("ink-")) {
      const download = page.waitForEvent("download");
      await el("#save").click();
      const picture = await download;
      assert.equal(await picture.failure(), null);
      if (process.env.REVIEW_DIR)
        await picture.saveAs(
          path.join(process.env.REVIEW_DIR, id + "-mono.png"),
        );
    }
    await el("#color").click();
    if (id === "qingming") {
      await el("[data-color=baimiao-mineral-indigo-amber]").click();
      assert(
        !(await page.evaluate(
          () => !!document.querySelector("html.gallery-mono"),
        )),
      );
      await el(".study-shell[data-palette=indigo-amber]").waitFor({
        state: "attached",
      });
    }
    await el("#sound").click();
    await el("#sound[aria-pressed=true]").waitFor();
    await el("#sound").click();
    await page.setViewportSize({ width: 360, height: 690 });
    await el("#controls").click();
    const panel = await el("#settings").boundingBox();
    assert(
      panel.x >= 0 &&
        panel.x + panel.width <= 360 &&
        panel.y + panel.height <= 690,
    );
    await page.keyboard.press("Escape");
    await el("#flights").click();
    await el(".gallery-tours button").first().click();
    const player = el(".gallery-transport");
    await player.waitFor();
    await player.locator("button").first().click();
    await page.keyboard.press("h");
    assert(!(await player.isVisible()));
    await page.keyboard.press("h");
    assert(await player.isVisible());
    await player.locator("button").last().click();
    assert(!(await player.isVisible()));
    assert.deepEqual(errors, []);
    console.log(id, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
