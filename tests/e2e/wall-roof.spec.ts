import { test, expect, type Page } from "./auth";
import { readFile } from "node:fs/promises";
import { CURRENT_PROJECT_FORMAT } from "../../src/domain/project-format";
import {
  createProject,
  makeWall,
  type Project,
} from "../../src/domain/project";
import type { Roof } from "../../src/domain/roofs";

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    const s = useStore.getState();
    return { doc: s.doc! as Project, history: s.history.past.length as number };
  });
}
async function saved(page: Page) {
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
}
async function selectWall(page: Page) {
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  const drawing = page.getByTestId("drawing"),
    box = (await drawing.boundingBox())!;
  const camera = JSON.parse((await drawing.getAttribute("data-camera"))!);
  await page.mouse.click(
    box.x + camera.x + 20000 * camera.scale,
    box.y + camera.y + 625 * camera.scale,
  );
  await expect(
    page.getByLabel("Altura da parede", { exact: true }),
  ).toBeVisible();
}
async function open(page: Page, configure?: (doc: Project) => void) {
  const doc = createProject("Paredes T-051", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const floor = doc.model.floors[0];
  doc.project.channelLevels = [];
  doc.project.groutSettings = {
    junctions: false,
    openings: false,
    ends: false,
    intervals: false,
    distance: 10000,
  };
  doc.project.unitPrices = {
    whole: 300,
    half: 150,
    channel: 400,
    "half-channel": 200,
  };
  doc.project.settlement = {
    ac1: { percent: 10000, yield: 1400, price: 3000 },
  };
  doc.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 40000, y: 0 }, 1250, floor.id, 28000, 1)!,
  ];
  const roof: Roof = {
    id: crypto.randomUUID(),
    name: "Cobertura principal",
    floorId: floor.id,
    x: 0,
    y: 0,
    width: 40000,
    depth: 40000,
    height: 28000,
    pitch: 2000,
    kind: "shed",
    orientation: "left",
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  const partial = {
    ...roof,
    id: crypto.randomUUID(),
    name: "Cobertura parcial",
    width: 10000,
  };
  doc.model.roofs = [roof, partial];
  configure?.(doc);
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "T051.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await saved(page);
  await selectWall(page);
  return { roof, partial };
}
async function apply(page: Page, id: string, mode = "cut") {
  await page
    .getByLabel("Telhado de referência da parede", { exact: true })
    .selectOption(id);
  await page
    .getByLabel("Tratamento do topo da parede", { exact: true })
    .selectOption(mode);
  await page
    .getByRole("button", { name: "Aplicar complemento", exact: true })
    .click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.mode,
    )
    .toBe(mode);
}
test("T-051 aplica recortes, atualiza vistas e compartilha orçamento/PDF @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page);
  const before = await snapshot(page);
  await apply(page, roof.id);
  const after = await snapshot(page);
  expect(after.history).toBe(before.history + 1);
  expect(after.doc.model.walls[0].height).toBe(28000);
  expect(after.doc.generated!.floors[0].courses).toHaveLength(52);
  expect(
    after.doc
      .generated!.floors[0].courses.flatMap((r) => r.pieces)
      .some((p) => p.cut),
  ).toBe(true);
  await page.screenshot({ path: ".tools/t051-properties.png" });
  await page.getByRole("button", { name: "Fiada", exact: true }).click();
  await page.getByLabel("Número da fiada").fill("46");
  await page.getByLabel("Número da fiada").press("Tab");
  await page.screenshot({ path: ".tools/t051-course.png" });
  await selectWall(page);
  await page
    .getByRole("button", { name: "Ver vista construtiva", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Voltar à Planta", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".tools/t051-construction.png" });
  await page
    .getByRole("button", { name: "Exportar desenhos", exact: true })
    .click();
  const exportDialog = page.getByRole("dialog", {
    name: "Exportar desenhos em PDF",
  });
  await exportDialog
    .getByRole("combobox", { name: "Conteúdo", exact: true })
    .selectOption("construction");
  await exportDialog
    .getByRole("combobox", {
      name: "Escala das vistas construtivas",
      exact: true,
    })
    .selectOption("maximum");
  await exportDialog
    .getByRole("button", { name: "Gerar PDF", exact: true })
    .click();
  await expect(
    exportDialog.getByRole("button", { name: "Baixar PDF", exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  await exportDialog.screenshot({ path: ".tools/t051-construction-pdf.png" });
  const constructionEvent = page.waitForEvent("download");
  await exportDialog
    .getByRole("button", { name: "Baixar PDF", exact: true })
    .click();
  const constructionFile = await constructionEvent;
  expect(
    (await readFile((await constructionFile.path())!))
      .subarray(0, 5)
      .toString(),
  ).toBe("%PDF-");
  await constructionFile.saveAs(".tools/t051-construction.pdf");
  await exportDialog
    .getByRole("button", { name: "Fechar exportação", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Voltar à Planta", exact: true })
    .click();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.getByRole("checkbox", { name: "Telhados", exact: true }).uncheck();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  await page.screenshot({ path: ".tools/t051-complement-3d.png" });
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  expect((await snapshot(page)).doc).toEqual(after.doc);
  await page.getByRole("button", { name: "Orçamento", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/recortadas/).first()).toBeVisible();
  await expect(dialog.getByText(/Área bruta: 12,8 m²/).first()).toBeVisible();
  const event = page.waitForEvent("download");
  await dialog
    .getByRole("button", { name: "Baixar orçamento em PDF", exact: true })
    .click();
  const download = await event;
  expect(
    (await readFile((await download.path())!)).subarray(0, 5).toString(),
  ).toBe("%PDF-");
  await page.screenshot({ path: ".tools/t051-budget.png" });
});
test("T-051 degraus, no-op, edição e desfazer preservam as operações corretas @fluxo", async ({
  page,
}) => {
  const { roof, partial } = await open(page);
  const initial = await snapshot(page);
  await expect(
    page
      .getByLabel("Telhado de referência da parede", { exact: true })
      .locator(`option[value="${partial.id}"]`),
  ).toHaveCount(0);
  expect(await snapshot(page)).toEqual(initial);
  await apply(page, roof.id);
  const bound = await snapshot(page);
  await page
    .getByLabel("Telhado de referência da parede", { exact: true })
    .selectOption("");
  await page
    .getByRole("button", { name: "Aplicar complemento", exact: true })
    .click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Escolha um telhado de referência." }),
  ).toBeVisible();
  expect(await snapshot(page)).toEqual(bound);
  await page
    .getByLabel("Telhado de referência da parede", { exact: true })
    .selectOption(roof.id);
  await page
    .getByLabel("Tratamento do topo da parede", { exact: true })
    .selectOption("steps");
  await page
    .getByRole("button", { name: "Aplicar complemento", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.mode,
    )
    .toBe("steps");
  await saved(page);
  const stepped = await snapshot(page);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.getByRole("checkbox", { name: "Telhados", exact: true }).uncheck();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  await page.screenshot({ path: ".tools/t051-steps-3d.png" });
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await selectWall(page);
  expect(
    stepped.doc
      .generated!.floors[0].courses.flatMap((r) => r.pieces)
      .some((p) => p.cut),
  ).toBe(false);
  await page.getByLabel("Altura da parede", { exact: true }).fill("280");
  await page.getByLabel("Altura da parede", { exact: true }).press("Enter");
  expect((await snapshot(page)).doc.model.walls[0].roofCompletion).toEqual(
    stepped.doc.model.walls[0].roofCompletion,
  );
  await page.getByLabel("Altura da parede", { exact: true }).fill("294");
  await page.getByLabel("Altura da parede", { exact: true }).press("Enter");
  await saved(page);
  await expect
    .poll(async () => (await snapshot(page)).doc.model.walls[0].height)
    .toBe(29400);
  expect(
    (await snapshot(page)).doc.model.walls[0].roofCompletion,
  ).toBeUndefined();
  await page.getByRole("button", { name: /Desfazer/ }).click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.mode,
    )
    .toBe("steps");
  await page.getByRole("button", { name: /Refazer/ }).click();
  await saved(page);
  await expect
    .poll(async () => (await snapshot(page)).doc.model.walls[0].height)
    .toBe(29400);
  expect(
    (await snapshot(page)).doc.model.walls[0].roofCompletion,
  ).toBeUndefined();
});

test("T-051 filtra telhados compatíveis e explica a ausência de opções @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page, (doc) => {
    const [valid, partial] = doc.model.roofs!;
    const otherFloor = {
      ...doc.model.floors[0],
      id: crypto.randomUUID(),
      name: "Superior",
      level: 35000,
    };
    doc.model.floors.push(otherFloor);
    doc.model.roofs = [
      partial,
      valid,
      {
        ...valid,
        id: crypto.randomUUID(),
        name: "Abaixo da parede",
        height: 27000,
      },
      {
        ...valid,
        id: crypto.randomUUID(),
        name: "Espessura descoberta",
        depth: 625,
      },
      {
        ...valid,
        id: crypto.randomUUID(),
        name: "Outro pavimento",
        floorId: otherFloor.id,
      },
      {
        ...valid,
        id: crypto.randomUUID(),
        name: "Outra compatível",
        height: 30000,
      },
    ];
  });
  const select = page.getByLabel("Telhado de referência da parede", {
    exact: true,
  });
  await expect(select.locator("option")).toHaveText([
    "Escolha o telhado",
    "Cobertura principal · 2",
    "Outra compatível · 5",
  ]);
  await select.selectOption(roof.id);
  await page.getByLabel("Altura da parede", { exact: true }).fill("980");
  await page.getByLabel("Altura da parede", { exact: true }).press("Enter");
  await saved(page);
  await expect(select).toBeDisabled();
  await expect(select).toHaveValue("");
  await expect(select.locator("option")).toHaveText(["Escolha o telhado"]);
  await expect(
    page.getByRole("button", { name: "Aplicar complemento", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Nenhum telhado compatível com esta parede.", {
      exact: true,
    }),
  ).toBeVisible();
  const beforeHelp = await snapshot(page);
  const help = page.getByRole("button", {
    name: "Por que não há telhados compatíveis?",
  });
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByText("Estar no mesmo pavimento da parede.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Cobrir todo o comprimento e toda a espessura/),
  ).toBeVisible();
  await expect(
    page.getByText(/Ter a face inferior igual ou acima da altura original/),
  ).toBeVisible();
  await page.screenshot({ path: ".tools/t051-roof-candidates-help.png" });
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "false");
  expect(await snapshot(page)).toEqual(beforeHelp);
});

test("T-051 invalida referência selecionada após mudar telhado e mantém ajuda em somente leitura @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page);
  const select = page.getByLabel("Telhado de referência da parede", {
    exact: true,
  });
  await select.selectOption(roof.id);
  await page.evaluate(async (id) => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    const state = useStore.getState();
    await state.commit(
      {
        ...state.doc,
        model: {
          ...state.doc.model,
          roofs: state.doc.model.roofs.map((r: Roof) =>
            r.id === id ? { ...r, height: 27000 } : r,
          ),
        },
      },
      "roof",
    );
  }, roof.id);
  await saved(page);
  await expect(select).toBeDisabled();
  await expect(select).toHaveValue("");
  await expect(
    page.getByRole("button", { name: "Aplicar complemento", exact: true }),
  ).toBeDisabled();
  await page.evaluate(async () => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    useStore.setState({ readonly: true });
  });
  const beforeHelp = await snapshot(page);
  expect(beforeHelp.doc.model.walls[0].roofCompletion).toBeUndefined();
  const help = page.getByRole("button", {
    name: "Por que não há telhados compatíveis?",
  });
  await expect(help).toBeEnabled();
  await help.click();
  await expect(help).toHaveAttribute("aria-expanded", "true");
  expect(await snapshot(page)).toEqual(beforeHelp);
});

test("T-051 perfil autônomo permite trocar modalidade sem telhados compatíveis @fluxo", async ({
  page,
}) => {
  await open(page, (doc) => {
    doc.model.roofs = [];
    doc.model.walls[0].roofCompletion = {
      mode: "cut",
      lines: [{ slope: 0, intercept: 600000000 }],
    };
  });
  const select = page.getByLabel("Telhado de referência da parede", {
    exact: true,
  });
  await expect(select).toBeDisabled();
  await expect(select.locator("option")).toHaveText(["Conservar perfil atual"]);
  await page
    .getByLabel("Tratamento do topo da parede", { exact: true })
    .selectOption("steps");
  await page
    .getByRole("button", { name: "Aplicar complemento", exact: true })
    .click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.mode,
    )
    .toBe("steps");
  expect(
    (await snapshot(page)).doc.model.walls[0].roofCompletion?.roofId,
  ).toBeUndefined();
  await page
    .getByRole("button", { name: "Remover complemento", exact: true })
    .click();
  await saved(page);
  await expect
    .poll(async () => (await snapshot(page)).doc.model.walls[0].roofCompletion)
    .toBeUndefined();
});
test("T-051 somente leitura bloqueia os controles do complemento @fluxo", async ({
  page,
}) => {
  await open(page);
  const before = await snapshot(page);
  await page.evaluate(async () => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    useStore.setState({ readonly: true });
  });
  await expect(
    page.getByRole("button", { name: "Aplicar complemento", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Telhado de referência da parede", { exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Tratamento do topo da parede", { exact: true }),
  ).toBeDisabled();
  expect((await snapshot(page)).doc).toEqual(before.doc);
});

test("T-051 alteração e exclusão do telhado atualizam/restauram sem perfis órfãos @fluxo", async ({
  page,
}) => {
  const { roof } = await open(page);
  await apply(page, roof.id);
  const original = (await snapshot(page)).doc.model.walls[0].roofCompletion!;
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page
    .getByLabel("Altura de referência (cm)", { exact: true })
    .fill("287");
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion!.lines[0]
          .intercept,
    )
    .toBe(original.lines[0].intercept + 700 * 20000);
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await saved(page);
  await expect
    .poll(async () =>
      (await snapshot(page)).doc.model.roofs!.some((r) => r.id === roof.id),
    )
    .toBe(false);
  expect(
    (await snapshot(page)).doc.model.walls[0].roofCompletion,
  ).toBeUndefined();
  expect((await snapshot(page)).doc.model.walls[0].height).toBe(28000);
  await page.getByRole("button", { name: /Desfazer/ }).click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.roofId,
    )
    .toBe(roof.id);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page
    .getByLabel("Comprimento da base (cm)", { exact: true })
    .fill("300");
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await saved(page);
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.walls[0].roofCompletion?.roofId ??
        null,
    )
    .toBeNull();
  const frozen = (await snapshot(page)).doc.model.walls[0].roofCompletion!;
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await saved(page);
  expect((await snapshot(page)).doc.model.walls[0].roofCompletion).toEqual(
    frozen,
  );
  const fileEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Baixar projeto", exact: true })
    .click();
  const file = await fileEvent;
  const text = await readFile((await file.path())!, "utf8");
  const exported = JSON.parse(text);
  expect(exported.model.walls[0].roofCompletion).toEqual(frozen);
  expect(exported.schemaVersion).toBe(CURRENT_PROJECT_FORMAT);
});
