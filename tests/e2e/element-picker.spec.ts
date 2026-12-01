import { test, expect, type Page } from "./auth";
import { createProject } from "../../src/domain/project";
import { imageCatalog } from "../../src/domain/image-catalog";
import { standardElement } from "../../src/domain/image-elements";

async function load(page: Page) {
  const doc = createProject("Seleção compacta", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  doc.model.imageElements = imageCatalog
    .slice(0, 2)
    .map((item) => standardElement(item, doc.model.floors[0].id));
  await page.getByTestId("import-file").setInputFiles({
    name: "selection.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  return doc;
}
async function state(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    const s = useStore.getState();
    return { doc: s.doc, history: s.history, selected: s.select };
  });
}
test("painel de seleção ancorado sem sobrepor o histórico @interface", async ({
  page,
}) => {
  await load(page);
  const before = await state(page);
  const trigger = page.getByRole("button", {
    name: "Selecionar elemento",
    exact: true,
  });
  const panel = page.getByRole("dialog", { name: "Seleção de elementos" });
  for (const [width, height] of [
    [1366, 768],
    [900, 680],
  ]) {
    await page.setViewportSize({ width, height });
    const box = (await trigger.boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(36);
    const undo = (await page
      .getByRole("button", { name: "Desfazer", exact: true })
      .boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(undo.x);
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("listbox", { name: "Elementos do pavimento" }),
    ).toBeFocused();
    const bounds = (await panel.boundingBox())!;
    expect(bounds.height).toBeLessThan(250);
    expect(bounds.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  await trigger.click();
  await page.getByRole("banner").click({ position: { x: 8, y: 8 } });
  await expect(panel).toBeHidden();
  expect(await state(page)).toEqual(before);
});

test("lista seleciona por teclado e mouse sem alterar documento @fluxo", async ({
  page,
}) => {
  const doc = await load(page);
  const before = await state(page);
  const trigger = page.getByRole("button", {
    name: "Selecionar elemento",
    exact: true,
  });
  const panel = page.getByRole("dialog", { name: "Seleção de elementos" });
  const list = page.getByRole("listbox", { name: "Elementos do pavimento" });
  await trigger.click();
  await expect(list.locator('optgroup[label="Objetos"] option')).toHaveCount(2);
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  expect((await state(page)).selected).toBe(before.selected);
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  expect((await state(page)).selected).toBe(doc.model.imageElements[0].id);
  await expect(
    page.getByRole("complementary", {
      name: "Propriedades do objeto",
      exact: true,
    }),
  ).toBeVisible();
  await trigger.click();
  await list.selectOption(doc.model.imageElements[1].id);
  await expect(panel).toBeHidden();
  expect((await state(page)).selected).toBe(doc.model.imageElements[1].id);
  await trigger.click();
  await list.selectOption("");
  expect((await state(page)).selected).toBeNull();
  const after = await state(page);
  expect(after.doc).toEqual(before.doc);
  expect(after.history).toEqual(before.history);
  await trigger.click();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect(trigger).toHaveCount(0);
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});
