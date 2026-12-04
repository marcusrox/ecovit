import { test, expect, type Page } from "./auth";
import {
  createProject,
  makeWall,
  type Project,
} from "../../src/domain/project";
import { cobogoOptions } from "../../src/domain/cobogo";

async function current(page: Page): Promise<Project> {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts";
    return (await import(path)).useStore.getState().doc;
  });
}
async function choose(page: Page, id: string) {
  await page.evaluate(async (id) => {
    const path = "/src/state/store.ts";
    (await import(path)).useStore.getState().choose(id);
  }, id);
}
async function open(page: Page, patterns = cobogoOptions) {
  const doc = createProject("Cobogós", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const wall = makeWall(
    { x: 0, y: 0 },
    { x: (patterns.length + 2) * 13750 + 5000, y: 0 },
    1250,
    doc.model.floors[0].id,
    28000,
    1,
  )!;
  doc.model.walls = [wall];
  doc.model.openings = patterns.map((p, i) => ({
    id: crypto.randomUUID(),
    wallId: wall.id,
    kind: "opening",
    cobogo: p.value,
    offset: 3750 + i * 13750,
    width: 10000,
    base: 7000,
    height: 14000,
  }));
  for (const [i, kind] of (["door", "window"] as const).entries())
    doc.model.openings.push({
      id: crypto.randomUUID(),
      wallId: wall.id,
      kind,
      offset: 3750 + (patterns.length + i) * 13750,
      width: 10000,
      base: 7000,
      height: 14000,
    });
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "cobogo.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  return current(page);
}

test("Cobogó: doze opções exclusivas de vão, histórico e reabertura @fluxo", async ({
  page,
}) => {
  const doc = await open(page);
  const opening = doc.model.openings[0];
  await choose(page, opening.id);
  const select = page.getByRole("combobox", { name: "Padrão de cobogó" });
  await expect(select.locator("option")).toHaveCount(13);
  for (const option of cobogoOptions) {
    await select.selectOption(option.value);
    await expect(select).toBeEnabled();
    await expect(
      page.getByRole("img", {
        name: `Prévia frontal do cobogó: ${option.label}`,
      }),
    ).toBeVisible();
    expect((await current(page)).model.openings[0].cobogo).toBe(option.value);
    if (cobogoOptions.indexOf(option) >= 6)
      await page
        .getByRole("img", { name: `Prévia frontal do cobogó: ${option.label}` })
        .screenshot({ path: `.tools/cobogo-${option.value}-preview.png` });
  }
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await choose(page, opening.id);
  await expect(select).toHaveValue("open-diagonal");
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  await choose(page, opening.id);
  await expect(select).toHaveValue("floral-arcs");
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: /Cobogós/ })
    .first()
    .click();
  await expect(page.getByTestId("drawing")).toBeVisible();
  await choose(page, opening.id);
  await expect(select).toHaveValue("floral-arcs");
  await page.screenshot({ path: ".tools/cobogo-properties-plan.png" });
  await select.selectOption("");
  await expect(select).toBeEnabled();
  expect((await current(page)).model.openings[0].cobogo).toBeUndefined();
  await expect(
    page.getByRole("img", { name: /Prévia frontal do cobogó/ }),
  ).toHaveCount(0);
  for (const o of doc.model.openings.filter((o) => o.kind !== "opening")) {
    await choose(page, o.id);
    await expect(select).toHaveCount(0);
  }
  await choose(page, opening.id);
  await page.evaluate(async () => {
    const path = "/src/state/store.ts";
    (await import(path)).useStore.setState({ readonly: true });
  });
  await expect(select).toBeDisabled();
});

test("Cobogó: seis novos padrões das referências na Planta e no 3D @interface", async ({
  page,
}) => {
  await open(page, cobogoOptions.slice(6));
  await page.screenshot({ path: ".tools/cobogo-references-plan.png" });
  const before = await current(page);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  const canvas = page.getByTestId("scene3d").locator("canvas");
  await expect(canvas).toHaveAttribute("data-camera", /.+/);
  await page.screenshot({ path: ".tools/cobogo-references-3d.png" });
  expect(await current(page)).toEqual(before);
});

test("Cobogó: tamanho e cor somente no 3D, gravação e histórico @fluxo", async ({
  page,
}) => {
  const doc = await open(page);
  const opening = doc.model.openings[0];
  await choose(page, opening.id);
  const size = page.getByRole("combobox", {
    name: "Tamanho do cobogó (3D)",
    exact: true,
  });
  const color = page.getByLabel("Cor do cobogó (3D)", { exact: true });
  await expect(size).toHaveValue("medium");
  await expect(color).toHaveValue("#d8c9b1");
  await page.mouse.move(5, 5);
  const before = await page.getByTestId("drawing").screenshot();
  await size.selectOption("small");
  await expect(size).toBeEnabled();
  await color.fill("#3477aa");
  await expect(color).toBeEnabled();
  await size.selectOption("large");
  await expect(size).toBeEnabled();
  await page.mouse.move(5, 5);
  expect(await page.getByTestId("drawing").screenshot()).toEqual(before);
  await page.screenshot({ path: ".tools/cobogo-size-color-properties.png" });
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await choose(page, opening.id);
  await expect(size).toHaveValue("small");
  await expect(color).toHaveValue("#3477aa");
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  await choose(page, opening.id);
  await expect(size).toHaveValue("large");
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: /Cobogós/ })
    .first()
    .click();
  await expect(page.getByTestId("drawing")).toBeVisible();
  await choose(page, opening.id);
  await expect(size).toHaveValue("large");
  await expect(color).toHaveValue("#3477aa");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.screenshot({ path: ".tools/cobogo-size-color-3d.png" });
});
