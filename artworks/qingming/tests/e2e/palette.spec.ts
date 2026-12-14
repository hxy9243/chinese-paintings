import { test, expect } from "./fixtures";
test("palette choice updates actual scene materials, preserves geometry and survives reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?capture=1");
  await page.waitForFunction(() => Boolean((window as any).qingmingStudy), {
    timeout: 120000,
  });
  const frame = () =>
    page.evaluate(() =>
      (window as any).qingmingStudy.frame(8, { zoom: 2.5, angle: 30 }),
    );
  // Compare the painting alone. The fixed toolbar overlaps the stage
  // and its keyboard focus ring changes after closing a menu.
  const scene = () =>
    page.locator(".study-stage").screenshot({
      style: ".gallery-tools {visibility:hidden!important}",
    });
  const original = await frame();
  const before = await scene();
  await page.locator("#color").click();
  await expect(page.locator(".gallery-swatch")).toHaveCount(7);
  await page.getByRole("button", { name: "River & ochre" }).click();
  await expect(page.locator("#gallery-colors")).toBeHidden();
  await expect(page.locator(".study-shell")).toHaveAttribute(
    "data-palette",
    "indigo-amber",
  );
  const indigo = await frame();
  expect(indigo.palette).toBe("indigo-amber");
  expect(indigo.triangles).toBe(original.triangles);
  expect((await scene()).equals(before)).toBe(false);
  await page.reload();
  await page.waitForFunction(() => Boolean((window as any).qingmingStudy), {
    timeout: 120000,
  });
  await page.locator("#color").click();
  await expect(page.locator(".gallery-swatch[aria-pressed=true]")).toHaveText(
    "River & ochre",
  );
  await page.locator("#controls").click();
  await expect(page.locator("#gallery-colors")).toBeHidden();
  const palette = page.getByRole("combobox", {
    name: "Color palette",
    exact: true,
  });
  await expect(palette).toHaveValue("indigo-amber");
  expect((await frame()).palette).toBe("indigo-amber");
  await palette.selectOption("silk");
  await page.keyboard.press("Escape");
  await frame();
  await expect(page.locator(".study-shell")).toHaveAttribute(
    "data-palette",
    "silk",
  );
  expect((await scene()).equals(before)).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  expect(errors).toEqual([]);
});
