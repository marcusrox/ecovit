import { test, expect, type Page } from "./auth";
import { createProject, type Point } from "../../src/domain/project";
import { rotateRoof, type Roof } from "../../src/domain/roofs";

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    return {
      doc: s.doc,
      history: s.history.past.length,
      mode: s.mode,
      active: s.activeFloorId,
    };
  });
}
async function open(
  page: Page,
  overlap: boolean | "separate" = false,
  fine = false,
) {
  const doc = createProject("Medidas T-049", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  let roof: Roof = {
    id: crypto.randomUUID(),
    floorId: doc.model.floors[0].id,
    name: "Casa",
    x: 0,
    y: 0,
    width: 40000,
    depth: 40000,
    kind: "gable",
    orientation: "y",
    height: 30000,
    pitch: 2000,
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  if (fine) roof = rotateRoof({ ...roof, width: 40001 });
  doc.model.roofs = [roof];
  if (overlap)
    doc.model.roofs.push({
      ...structuredClone(roof),
      id: crypto.randomUUID(),
      name: "Varanda",
      x: overlap === "separate" ? 60000 : roof.x,
      pitch: 4000,
    });
  doc.model.measurements = [
    {
      id: crypto.randomUUID(),
      floorId: roof.floorId,
      a: { x: -100000, y: -100000 },
      b: { x: -50000, y: -100000 },
    },
  ];
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "medidas.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  return { doc, roof };
}
async function screen(page: Page, p: Point) {
  return page.getByTestId("roof-canvas").evaluate((element, p) => {
    const svg = element as SVGSVGElement,
      point = svg.createSVGPoint();
    point.x = p.x;
    point.y = p.y;
    const q = point.matrixTransform(svg.getScreenCTM()!);
    return { x: q.x, y: q.y };
  }, p);
}
async function click(page: Page, p: Point) {
  const q = await screen(page, p);
  await page.mouse.click(q.x, q.y);
}
async function create(
  page: Page,
  a = { x: 0, y: 20000 },
  b = { x: 40000, y: 20000 },
  offset = { x: 20000, y: 25000 },
) {
  await click(page, a);
  const q = await screen(page, b);
  await page.mouse.move(q.x, q.y);
  await click(page, b);
  await click(page, offset);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.measurements.filter(
          (m: { mode?: string }) => m.mode === "roof",
        ).length,
    )
    .toBe(1);
  return (await snapshot(page)).doc.model.measurements.find(
    (m: { mode?: string }) => m.mode === "roof",
  );
}
test("T-049 referência automática pelo canto atraído sem seleção prévia @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page, "separate");
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  const corner = await screen(page, { x: roof.x, y: roof.y });
  // Raw pointer lies outside every roof, but within the corner's snap radius.
  await page.mouse.click(corner.x - 3, corner.y - 3);
  await expect(
    page.getByRole("dialog", { name: "Escolha o elemento", exact: true }),
  ).not.toBeVisible();
  await click(page, { x: roof.x + roof.width, y: roof.y });
  await click(page, { x: roof.x + roof.width / 2, y: roof.y - 5000 });
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements.length)
    .toBe(2);
  const m = (await snapshot(page)).doc.model.measurements[1];
  expect(m.roofId).toBe(roof.id);
  expect(m.a).toEqual({ x: roof.x, y: roof.y });
  await expect(
    page.locator(`[data-roof-measurement="${m.id}"]`),
  ).not.toContainText("indisponível");
});

test("T-049 dois comprimentos, referência explícita, separação e reabertura @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page, true);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  const before = await snapshot(page);
  await click(page, { x: 0, y: 20000 });
  await click(page, { x: 40000, y: 20000 });
  expect((await snapshot(page)).doc.model.measurements).toHaveLength(1);
  const preview = page.locator("[data-roof-measurement]");
  await expect(preview).toContainText("Horizontal: 400 cm");
  await expect(preview).toContainText("Cobertura: 407,92 cm");
  await click(page, { x: 20000, y: 25000 });
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements.length)
    .toBe(2);
  const after = await snapshot(page),
    m = after.doc.model.measurements.find(
      (m: { mode?: string }) => m.mode === "roof",
    );
  expect(m).toMatchObject({
    roofId: roof.id,
    a: { x: 0, y: 20000 },
    b: { x: 40000, y: 20000 },
    offset: 5000,
  });
  expect(after.history).toBe(before.history + 1);
  expect(after.doc.generated).toEqual(before.doc.generated);
  await expect(
    page.getByRole("button", { name: "Medida", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByLabel("Medida de telhado selecionada", { exact: true }),
  ).toHaveValue("");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await expect(preview).toBeHidden();
  await page
    .getByRole("button", { name: "Selecionar elemento", exact: true })
    .click();
  const list = page.getByRole("listbox", { name: "Elementos do pavimento" });
  expect(await list.locator(`option[value="${m.id}"]`).count()).toBe(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(preview).toBeVisible();
  await page.getByRole("button", { name: "Selecionar", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByLabel("Inclinação (%)", { exact: true }).fill("30");
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await expect(preview).toContainText("Cobertura: 417,61 cm");
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.screenshot({ path: ".tools/t049/editor.png" });
  await page.reload();
  await page
    .getByRole("button")
    .filter({ hasText: "Medidas T-049 (cópia)" })
    .click();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Cobertura: 417,61 cm",
  );
  expect(
    (await snapshot(page)).doc.model.measurements.find(
      (n: { id: string }) => n.id === m.id,
    ),
  ).toEqual(m);
});
test("T-049 escolha em sobreposição, troca de referência, exclusão e desfazer @fluxo", async ({
  page,
}) => {
  const { roof, doc } = await open(page, true),
    other = doc.model.roofs![1];
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  await click(page, { x: 0, y: 20000 });
  const dialog = page.getByRole("dialog", {
    name: "Escolha o elemento",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Casa · 1", exact: true }).click();
  expect((await snapshot(page)).doc.model.measurements).toHaveLength(1);
  const m = await create(page);
  expect(m.roofId).toBe(roof.id);
  await page
    .getByLabel("Medida de telhado selecionada", { exact: true })
    .selectOption(m.id);
  const reference = page.getByLabel("Telhado de referência", { exact: true });
  await reference.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  expect((await snapshot(page)).doc.model.measurements[1].roofId).toBe(roof.id);
  await reference.selectOption(other.id);
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements[1].roofId)
    .toBe(other.id);
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Cobertura: 430,81 cm",
  );
  await page.getByRole("button", { name: "Selecionar", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(other.id);
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(1);
  expect(
    (await snapshot(page)).doc.model.measurements[1].roofId,
  ).toBeUndefined();
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Sem telhado de referência",
  );
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements[1].roofId)
    .toBe(other.id);
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Cobertura: 430,81 cm",
  );
  expect((await snapshot(page)).doc.model.measurements[1].a).toEqual(m.a);
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  await page
    .getByLabel("Medida de telhado selecionada", { exact: true })
    .selectOption(m.id);
  await page.getByTestId("roof-canvas").focus();
  await page.keyboard.press("Delete");
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements.length)
    .toBe(1);
});
test("T-049 órfã sem telhados, edição XY, enquadramento e somente leitura @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  const m = await create(page);
  await page.getByRole("button", { name: "Selecionar", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(0);
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  await page
    .getByLabel("Medida de telhado selecionada", { exact: true })
    .selectOption(m.id);
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  const a = await screen(page, m.a),
    end = await screen(page, { x: 10000, y: 20000 });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements[1].a.x)
    .toBe(10000);
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Horizontal: 300 cm",
  );
  await expect(page.locator(`[data-roof-measurement="${m.id}"]`)).toContainText(
    "Sem telhado de referência",
  );
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const p = "/src/state/store.ts",
      { useStore } = await import(p);
    useStore.setState({ readonly: true });
  });
  const before = await snapshot(page);
  await expect(
    page.getByRole("button", { name: "Excluir medida", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Telhado de referência", { exact: true }),
  ).toBeDisabled();
  await click(page, { x: 0, y: 25000 });
  await page.keyboard.press("Delete");
  expect((await snapshot(page)).doc).toEqual(before.doc);
});
test("T-049 meia unidade, Alt, cancelamento e guarda de rascunho @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page, false, true);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByLabel("Nome do telhado", { exact: true }).fill("Rascunho");
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  const guard = page
    .getByRole("dialog")
    .filter({ hasText: "Continuar editando" });
  await expect(guard).toBeVisible();
  await guard
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Rascunho",
  );
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  await guard
    .getByRole("button", { name: "Descartar e continuar", exact: true })
    .click();
  await click(page, { x: roof.x, y: roof.y });
  await page.keyboard.press("Escape");
  expect((await snapshot(page)).doc.model.measurements).toHaveLength(1);
  await expect(page.locator("[data-roof-measurement]")).toHaveCount(0);
  await page
    .getByLabel("Telhado de referência", { exact: true })
    .selectOption(roof.id);
  const m = await create(
    page,
    { x: roof.x, y: roof.y },
    { x: roof.x + roof.width, y: roof.y + roof.depth },
    { x: roof.x + 10000, y: roof.y + 30000 },
  );
  expect(m.a).toEqual({ x: roof.x, y: roof.y });
  expect(m.b).toEqual({ x: roof.x + roof.width, y: roof.y + roof.depth });
  await expect(
    page.locator(`[data-roof-measurement="${m.id}"]`),
  ).not.toContainText("indisponível");
  await click(page, { x: roof.x + 1000, y: roof.y + 1000 });
  const q = await screen(page, {
    x: roof.x + roof.width - 200,
    y: roof.y + roof.depth,
  });
  await page.mouse.move(q.x, q.y);
  await page.keyboard.down("Alt");
  await click(page, { x: roof.x + roof.width - 200, y: roof.y + roof.depth });
  await page.keyboard.up("Alt");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  expect((await snapshot(page)).doc.model.measurements).toHaveLength(2);
});

test("T-049 clique na alça não desloca ponto livre pela atração @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByRole("button", { name: "Medida", exact: true }).click();
  await page.keyboard.down("Alt");
  await click(page, { x: 200, y: 20000 });
  await page.keyboard.up("Alt");
  await click(page, { x: 40000, y: 20000 });
  await click(page, { x: 20000, y: 25000 });
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements.length)
    .toBe(2);
  const m = (await snapshot(page)).doc.model.measurements[1];
  expect(m.a).toEqual({ x: 200, y: 20000 });
  await page.evaluate(async () => {
    const path = "/src/state/preferences.ts",
      { usePreferences } = await import(path);
    usePreferences.setState({
      labels: { ...usePreferences.getState().labels, measure: false },
    });
  });
  await page
    .getByLabel("Medida de telhado selecionada", { exact: true })
    .selectOption(m.id);
  const before = await snapshot(page);
  const drawing = page.locator(`[data-roof-measurement="${m.id}"]`);
  await expect(drawing.locator("text")).toHaveCount(0);
  const anchor = await screen(page, m.a);
  await page.mouse.move(anchor.x, anchor.y);
  await page.mouse.down();
  await expect(drawing.locator("text")).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator("[data-measure-end]")).toHaveCount(2);
  expect((await snapshot(page)).doc.model.measurements[1]).toEqual(m);
  expect((await snapshot(page)).history).toBe(before.history);
  const start = await screen(page, m.a),
    tiny = await screen(page, { x: 250, y: 20000 });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(tiny.x, tiny.y);
  await expect(drawing.locator("text")).toHaveCount(0);
  await page.mouse.up();
  expect((await snapshot(page)).doc.model.measurements[1]).toEqual(m);
  expect((await snapshot(page)).history).toBe(before.history);
  const finish = await screen(page, { x: 1000, y: 20000 });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(finish.x, finish.y, { steps: 4 });
  await expect(drawing.locator("text")).toHaveCount(2);
  await page.mouse.up();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.measurements[1].a.x)
    .toBe(1000);
  expect((await snapshot(page)).doc.model.measurements[1].b).toEqual(m.b);
  expect((await snapshot(page)).doc.model.measurements[1].offset).toBe(
    m.offset,
  );
  expect((await snapshot(page)).history).toBe(before.history + 1);
  await expect(drawing.locator("text")).toHaveCount(0);
});
