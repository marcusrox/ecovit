import { test, expect, type Page } from "./auth";
import { createProject } from "../../src/domain/project";
import type { Roof } from "../../src/domain/roofs";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

async function state(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    return {
      doc: s.doc,
      past: s.history.past.length,
      mode: s.mode,
      active: s.activeFloorId,
    };
  });
}
async function fixture(page: Page, identified = true, withAnotherRoof = false) {
  const doc = createProject("T-048 Coberturas", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  doc.model.floors.push({
    ...doc.model.floors[0],
    id: crypto.randomUUID(),
    name: "Superior",
    level: 35000,
  });
  const roof: Roof = {
    id: crypto.randomUUID(),
    floorId: doc.model.floors[1].id,
    name: "Casa",
    x: 0,
    y: 0,
    width: 40000,
    depth: 30000,
    height: 30000,
    pitch: 2000,
    kind: "gable",
    orientation: "y",
    eaves: { left: 5000, right: 5000, top: 5000, bottom: 5000 },
    ...(identified
      ? { covering: { type: "ceramic" as const, description: "Colonial" } }
      : {}),
    budget: { coverPrice: 10000, structurePrice: 5000 },
  };
  doc.model.roofs = [roof];
  if (withAnotherRoof)
    doc.model.roofs.push({
      ...structuredClone(roof),
      id: crypto.randomUUID(),
      name: "Anexo",
    });
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "telhado.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  return roof;
}
async function budget(page: Page) {
  await page.getByRole("button", { name: "Orçamento", exact: true }).click();
  return page.getByRole("dialog", { name: "Orçamento", exact: true });
}
async function closeBudget(page: Page) {
  await page
    .getByRole("dialog", { name: "Orçamento", exact: true })
    .getByRole("button", { name: "Voltar ao desenho", exact: true })
    .click();
}
test("T-048 preços, rascunhos, PDF e formulário geométrico preservam dados @fluxo", async ({
  page,
}) => {
  const roof = await fixture(page, false);
  const dialog = await budget(page);
  await dialog
    .getByRole("button", { name: /Localizar: Cobertura · Casa/ })
    .click();
  await expect(
    page.getByLabel("Tipo de cobertura", { exact: true }),
  ).toBeFocused();
  await page
    .getByLabel("Tipo de cobertura", { exact: true })
    .selectOption("ceramic");
  await page
    .getByLabel("Modelo/descrição da cobertura", { exact: true })
    .fill("  Colonial  ");
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[0].covering)
    .toEqual({ type: "ceramic", description: "Colonial" });
  const geometry = (await state(page)).doc.model.roofs[0];
  await page.getByLabel("Inclinação (%)", { exact: true }).fill("30");
  await budget(page);
  const cover = dialog.getByRole("textbox", { name: /Preço da cobertura/ });
  const structure = dialog.getByRole("textbox", {
    name: /Custo da estrutura por área/,
  });
  await expect(
    dialog.getByRole("region", { name: "Telhados", exact: true }),
  ).toContainText("R$ 3.059,41");
  await cover.fill("-1");
  await structure.focus();
  await expect(cover).toHaveAttribute("aria-invalid", "true");
  await dialog.getByRole("button", { name: "Baixar orçamento em PDF" }).click();
  await expect(dialog).toContainText("Conclua ou corrija os campos");
  expect((await state(page)).doc.model.roofs[0].budget).toEqual(roof.budget);
  await cover.fill("120");
  await structure.focus();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[0].budget.coverPrice)
    .toBe(12000);
  await structure.fill("0");
  await structure.press("Enter");
  await expect
    .poll(
      async () => (await state(page)).doc.model.roofs[0].budget.structurePrice,
    )
    .toBe(0);
  await closeBudget(page);
  await expect(page.getByLabel("Inclinação (%)", { exact: true })).toHaveValue(
    "30",
  );
  expect((await state(page)).doc.model.roofs[0].pitch).toBe(2000);
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[0].pitch)
    .toBe(3000);
  expect((await state(page)).doc.model.roofs[0]).toMatchObject({
    covering: geometry.covering,
    budget: { coverPrice: 12000, structurePrice: 0 },
  });
  await budget(page);
  await expect(
    dialog.getByRole("status", { name: "Salvamento do orçamento" }),
  ).toHaveText("Salvo · orçamento no projeto");
  const before = await state(page);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Baixar orçamento em PDF" }).click();
  const file = await download;
  const bytes = await readFile((await file.path())!);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0);
  await file.saveAs(".tools/t048/budget.pdf");
  const blocks = await page.evaluate(async () => {
    const path = "/src/app/budget-report/model.ts",
      { prepareBudgetReport } = await import(path);
    const storePath = "/src/state/store.ts",
      { useStore } = await import(storePath);
    return prepareBudgetReport(useStore.getState().doc, new Date()).blocks;
  });
  const roofTable = blocks.find(
    (b: { kind: string; title?: string }) =>
      b.kind === "table" && b.title?.startsWith("Casa · Superior"),
  );
  expect(roofTable.rows).toEqual(
    expect.arrayContaining([
      expect.arrayContaining(["Cobertura", "120,00"]),
      expect.arrayContaining(["Estrutura", "0,00"]),
    ]),
  );
  expect(await state(page)).toEqual(before);
  await dialog
    .getByRole("region", { name: "Telhados", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".tools/t048/budget.png", fullPage: true });
  await page.reload();
  await page
    .getByRole("button")
    .filter({ hasText: "T-048 Coberturas (cópia)" })
    .click();
  await expect
    .poll(async () => (await state(page)).doc?.model.roofs[0].budget)
    .toEqual({ coverPrice: 12000, structurePrice: 0 });
  expect((await state(page)).doc.model.roofs[0].covering).toEqual({
    type: "ceramic",
    description: "Colonial",
  });
});

test("T-048 localização por identidade, guardas e consulta somente leitura @fluxo", async ({
  page,
}) => {
  const roof = await fixture(page, false),
    initial = await state(page);
  let dialog = await budget(page);
  await dialog
    .getByRole("button", { name: /Localizar: Cobertura · Casa/ })
    .click();
  await expect(
    page.getByLabel("Tipo de cobertura", { exact: true }),
  ).toBeFocused();
  expect((await state(page)).active).toBe(roof.floorId);
  expect((await state(page)).mode).toBe("roof");
  expect((await state(page)).past).toBe(initial.past);
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(
    page.getByLabel("Tipo de cobertura", { exact: true }),
  ).not.toBeFocused();
  await page
    .getByLabel("Modelo/descrição da cobertura", { exact: true })
    .fill("Rascunho");
  dialog = await budget(page);
  await dialog
    .getByRole("button", { name: /Localizar: Cobertura · Casa/ })
    .click();
  const guard = page
    .getByRole("dialog")
    .filter({ hasText: "Continuar editando" });
  await expect(guard).toBeVisible();
  await guard
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await closeBudget(page);
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path);
    useStore.setState({ readonly: true });
  });
  dialog = await budget(page);
  await expect(
    dialog.getByRole("textbox", { name: /Preço da cobertura/ }),
  ).toBeDisabled();
  await dialog
    .getByRole("button", { name: /Localizar: Cobertura · Casa/ })
    .click();
  await expect(
    page.getByLabel("Tipo de cobertura", { exact: true }),
  ).toBeDisabled();
  expect((await state(page)).doc).toEqual(initial.doc);
});

test("T-048 cobertura opcional, validação, duplicação e giro conservam preços @fluxo", async ({
  page,
}) => {
  const roof = await fixture(page);
  await page
    .getByLabel("Pavimento", { exact: true })
    .selectOption(roof.floorId);
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  const type = page.getByLabel("Tipo de cobertura", { exact: true });
  expect(
    await type
      .locator("option")
      .evaluateAll((options) =>
        options.map((o) => (o as HTMLOptionElement).value),
      ),
  ).toEqual(["", "ceramic", "sandwich", "fiber-cement", "metal", "other"]);
  const description = page.getByLabel("Modelo/descrição da cobertura", {
    exact: true,
  });
  const apply = page.getByRole("button", {
    name: "Aplicar alterações",
    exact: true,
  });
  await description.fill("x".repeat(161));
  await expect(description).toHaveAttribute("aria-invalid", "true");
  await expect(apply).toBeDisabled();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(description).toHaveValue("Colonial");
  await type.selectOption("");
  await apply.click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[0].covering)
    .toEqual({ description: "Colonial" });
  expect((await state(page)).doc.model.roofs[0].budget).toEqual(roof.budget);
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await page
    .getByRole("button", { name: "Criar telhado", exact: true })
    .last()
    .click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs.length)
    .toBe(2);
  const copy = (await state(page)).doc.model.roofs[1];
  expect(copy.budget).toEqual(roof.budget);
  expect(copy.covering).toEqual({ description: "Colonial" });
  expect(copy.id).not.toBe(roof.id);
  await page.getByRole("button", { name: "Girar 90°", exact: true }).click();
  await apply.click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[1].orientation)
    .toBe("x");
  expect((await state(page)).doc.model.roofs[1].budget).toEqual(roof.budget);
  await type.selectOption("other");
  await description.fill("");
  await apply.click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs[1].covering)
    .toEqual({ type: "other" });
  expect((await state(page)).doc.model.roofs[0].covering).toEqual({
    description: "Colonial",
  });
});

test("T-048 exclusão e desfazer não ressuscitam rascunhos financeiros @fluxo", async ({
  page,
}) => {
  const roof = await fixture(page, true, true);
  let dialog = await budget(page);
  const price = dialog.getByRole("textbox", {
    name: /Preço da cobertura.*Casa/,
  });
  const otherPrice = dialog.getByRole("textbox", {
    name: /Preço da cobertura.*Anexo/,
  });
  await otherPrice.fill("-2");
  await price.fill("-1");
  await price.press("Tab");
  await expect(price).toHaveAttribute("aria-invalid", "true");
  await closeBudget(page);
  await page
    .getByLabel("Pavimento", { exact: true })
    .selectOption(roof.floorId);
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs.length)
    .toBe(1);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect
    .poll(async () => (await state(page)).doc.model.roofs.length)
    .toBe(2);
  dialog = await budget(page);
  await expect(price).toHaveValue("100,00");
  await expect(price).toHaveAttribute("aria-invalid", "false");
  await expect(otherPrice).toHaveValue("-2");
  await expect(otherPrice).toHaveAttribute("aria-invalid", "true");
  await expect(
    dialog.getByRole("region", { name: "Telhados", exact: true }),
  ).toContainText("R$ 3.059,41");
  expect((await state(page)).doc.model.roofs[0].budget).toEqual(roof.budget);
});
