import { test, expect } from "./auth";
import { createProject, makeWall } from "../../src/domain/project";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";

test(
  "T-047 exporta cadeias completas com perfis e preserva a consulta",
  { tag: "@fluxo" },
  async ({ page }) => {
    const doc = createProject("Vistas construtivas T-047", {
      length: 2500,
      width: 1250,
      height: 700,
    });
    const floorId = doc.model.floors[0].id;
    const wall = (
      x: number,
      y: number,
      ex: number,
      ey: number,
      height = 28000,
    ) => makeWall({ x, y }, { x: ex, y: ey }, 1250, floorId, height, 1)!;
    doc.model.walls = [
      wall(0, 0, 10000, 0),
      wall(10000, 0, 20000, 0, 21000),
      wall(20000, 0, 30000, 0),
      wall(10000, 1250, 10000, 11250),
    ];
    doc.project.channelLevels = [{ id: crypto.randomUUID(), top: 14000 }];
    doc.model.floors[0].groutMode = "reinforced";
    doc.model.floors[0].channelReinforcement = {
      enabled: true,
      count: 2,
      diameter: 100,
    };
    doc.model.floors[0].clamps = {
      enabled: true,
      diameter: 63,
      length: 3250,
      schedule: { mode: "list", courses: [5, 9, 13] },
    };
    doc.model.openings = [
      {
        id: crypto.randomUUID(),
        wallId: doc.model.walls[2].id,
        kind: "window",
        offset: 2500,
        width: 5000,
        base: 7000,
        height: 7000,
      },
    ];
    await page.goto("/");
    await page.getByTestId("import-file").setInputFiles({
      name: "construction.ecovit",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await expect(page.getByRole("status")).toContainText("Salvo", {
      timeout: 60000,
    });
    await page.evaluate(async (id) => {
      const file = "/src/state/store.ts";
      const { useStore } = await import(file);
      useStore.getState().choose(id);
    }, doc.model.walls[1].id);
    await page
      .getByRole("button", { name: "Ver vista construtiva", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Inverter vista", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "Alvenaria", exact: true })
      .uncheck();
    const before = await page.evaluate(async () => {
      const file = "/src/state/store.ts";
      const { useStore } = await import(file);
      const s = useStore.getState();
      return JSON.stringify({
        doc: s.doc,
        selected: s.select,
        mode: s.mode,
        course: s.course,
        activeFloorId: s.activeFloorId,
        history: s.history,
      });
    });
    const camera = await page
      .getByTestId("wall-construction-drawing")
      .getAttribute("data-camera");
    await page
      .getByRole("button", { name: "Exportar desenhos", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Exportar desenhos em PDF",
    });
    await dialog
      .getByRole("combobox", { name: "Conteúdo", exact: true })
      .selectOption("construction");
    await expect(dialog).toContainText("Vistas a gerar: 2");
    await expect(
      dialog.getByRole("combobox", { name: "Selecionar fiadas", exact: true }),
    ).toHaveCount(0);
    await expect(
      dialog.getByRole("group", { name: "Elementos da planta" }),
    ).toHaveCount(0);
    const generate = dialog.getByRole("button", {
      name: "Gerar PDF",
      exact: true,
    });
    await dialog
      .getByRole("combobox", {
        name: "Escala das vistas construtivas",
        exact: true,
      })
      .selectOption("10");
    await generate.click();
    await expect(dialog.getByRole("alert")).toContainText("não cabe inteira");
    await expect(
      dialog.getByRole("button", { name: "Baixar PDF", exact: true }),
    ).toBeDisabled();
    await dialog
      .getByRole("combobox", {
        name: "Escala das vistas construtivas",
        exact: true,
      })
      .selectOption("20");
    await dialog
      .getByRole("combobox", { name: "Papel", exact: true })
      .selectOption("A3");
    await dialog
      .getByRole("combobox", { name: "Orientação", exact: true })
      .selectOption("true");
    await generate.click();
    const download = dialog.getByRole("button", {
      name: "Baixar PDF",
      exact: true,
    });
    await expect(download).toBeEnabled({ timeout: 30000 });
    await expect(dialog.getByLabel("Página 1 do PDF gerado")).toBeVisible();
    await dialog.screenshot({ path: ".tools/t047/preview.png" });
    const event = page.waitForEvent("download");
    await download.click();
    const file = await event;
    const bytes = await readFile((await file.path())!);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo((420 * 72) / 25.4, 3);
    await file.saveAs(".tools/t047/construction.pdf");
    await dialog
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await expect(dialog.getByLabel("Página 2 do PDF gerado")).toBeVisible();
    await expect
      .poll(async () =>
        dialog.getByLabel("Página 2 do PDF gerado").evaluate((node) => {
          const canvas = node as HTMLCanvasElement;
          const pixels = canvas
            .getContext("2d")!
            .getImageData(0, 0, canvas.width, canvas.height).data;
          let masonry = 0;
          for (let i = 0; i < pixels.length; i += 4)
            if (
              pixels[i] > 170 &&
              pixels[i + 1] > 100 &&
              pixels[i + 1] < 220 &&
              pixels[i + 2] < 180
            )
              masonry++;
          return masonry;
        }),
      )
      .toBeGreaterThan(100);
    await dialog.screenshot({ path: ".tools/t047/preview-profile.png" });
    await dialog
      .getByRole("combobox", {
        name: "Escala das vistas construtivas",
        exact: true,
      })
      .selectOption("50");
    await expect(download).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Inverter vista", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("checkbox", { name: "Alvenaria", exact: true }),
    ).not.toBeChecked();
    await expect(page.getByTestId("wall-construction-drawing")).toHaveAttribute(
      "data-camera",
      camera!,
    );
    const after = await page.evaluate(async () => {
      const file = "/src/state/store.ts";
      const { useStore } = await import(file);
      const s = useStore.getState();
      return JSON.stringify({
        doc: s.doc,
        selected: s.select,
        mode: s.mode,
        course: s.course,
        activeFloorId: s.activeFloorId,
        history: s.history,
      });
    });
    expect(after).toBe(before);
  },
);

test(
  "T-047 troca pavimento, informa composição parcial e permite repetir após falha de fonte",
  { tag: "@interface" },
  async ({ page }) => {
    const doc = createProject("Referência parcial T-047", {
      length: 2500,
      width: 1250,
      height: 700,
    });
    const floor = doc.model.floors[0];
    doc.model.walls = [
      makeWall({ x: 0, y: 0 }, { x: 10000, y: 0 }, 1250, floor.id, 21000, 1)!,
    ];
    const empty = {
      ...structuredClone(floor),
      id: crypto.randomUUID(),
      name: "Vazio",
      level: 28000,
    };
    doc.model.floors.push(empty);
    await page.goto("/");
    await page.getByTestId("import-file").setInputFiles({
      name: "partial.ecovit",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await expect(page.getByRole("status")).toContainText("Salvo", {
      timeout: 60000,
    });
    await page.evaluate(async () => {
      const file = "/src/state/store.ts";
      const { useStore } = await import(file);
      const d = structuredClone(useStore.getState().doc!);
      d.generated!.floors[0].courses = [];
      d.generationState.diagnostics = [
        {
          code: "unsupported",
          course: 0,
          x: 0,
          y: 0,
          severity: "error",
          message: "Componente sem solução no ensaio",
          wallIds: [d.model.walls[0].id],
          floorId: d.model.floors[0].id,
        },
        {
          code: "unplaced",
          course: 0,
          x: 0,
          y: 0,
          severity: "info",
          message: "Aviso sem posição no ensaio",
          wallIds: [],
          floorId: d.model.floors[0].id,
        },
      ];
      useStore.setState({ doc: d });
    });
    await page.setViewportSize({ width: 900, height: 680 });
    await page
      .getByRole("button", { name: "Exportar desenhos", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Exportar desenhos em PDF",
    });
    await dialog
      .getByRole("combobox", { name: "Conteúdo", exact: true })
      .selectOption("construction");
    const floors = dialog.getByRole("combobox", {
      name: "Pavimento da exportação",
      exact: true,
    });
    await floors.selectOption(empty.id);
    await expect(dialog.getByRole("alert")).toContainText("não tem paredes");
    const generate = dialog.getByRole("button", {
      name: "Gerar PDF",
      exact: true,
    });
    await expect(generate).toBeDisabled();
    await floors.selectOption(floor.id);
    await expect(dialog).toContainText("Vistas a gerar: 1");
    await page.route("**/fonts/ibm-plex/sans-latin.woff2", (route) =>
      route.fulfill({ status: 500, body: "Falha no ensaio" }),
    );
    await generate.click();
    await expect(dialog.getByRole("alert")).toContainText("fonte das vistas");
    await page.unroute("**/fonts/ibm-plex/sans-latin.woff2");
    await generate.click();
    const download = dialog.getByRole("button", {
      name: "Baixar PDF",
      exact: true,
    });
    await expect(download).toBeEnabled({ timeout: 30000 });
    const event = page.waitForEvent("download");
    await download.click();
    const file = await event;
    const pdf = await PDFDocument.load(await readFile((await file.path())!));
    expect(pdf.getPageCount()).toBe(2);
    await file.saveAs(".tools/t047/partial.pdf");
    await dialog.screenshot({ path: ".tools/t047/partial.png" });
    await floors.selectOption(empty.id);
    await expect(download).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  },
);
