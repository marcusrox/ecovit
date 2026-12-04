import { test, expect, type Page } from "./auth";
import { readFile } from "node:fs/promises";
import {
  createProject,
  defaultGroutSettings,
  makeWall,
} from "../../src/domain/project";
import { addFloor } from "../../src/domain/floors";

async function openMarkerProject(page: Page) {
  const d = createProject("Detalhes dos marcadores", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  d.project.channelLevels = [];
  d.project.groutSettings = defaultGroutSettings(false);
  const floor = d.model.floors[0].id;
  d.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 15000, y: 0 }, 1250, floor, 28000, 1)!,
    makeWall({ x: 13750, y: 0 }, { x: 30000, y: 0 }, 1250, floor, 28000, 1)!,
  ];
  await page.getByTestId("import-file").setInputFiles({
    name: "marcadores.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await expect(page.getByRole("status")).toContainText("Salvo");
  await page.getByRole("button", { name: "Fiada", exact: true }).click();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  return d;
}

async function inspectionSnapshot(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts";
    const { useStore } = await import(path);
    const s = useStore.getState();
    return {
      doc: s.doc,
      past: s.history.past,
      future: s.history.future,
      saved: s.saved,
    };
  });
}

test(
  "círculo abre detalhes por clique e teclado e permite revisar paredes sem escrita",
  { tag: "@interface" },
  async ({ page }, testInfo) => {
    const d = await openMarkerProject(page);
    const before = await inspectionSnapshot(page);
    const marker = page
      .getByRole("button", { name: /Pendências no local/ })
      .first();
    const panel = page.getByRole("dialog", { name: "Detalhes da pendência" });
    await expect(marker).toHaveCSS("border-radius", "50%");
    await marker.click();
    await expect(panel).toBeFocused();
    await expect(panel).toContainText("paredes 1 e 2");
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const path = "/src/state/store.ts";
          return (await import(path)).useStore.getState().diagnosticWalls;
        }),
      )
      .toEqual(d.model.walls.map((w) => w.id).sort());
    await page
      .getByTestId("drawing")
      .locator("..")
      .screenshot({ path: testInfo.outputPath("detalhes-pendencia.png") });
    await panel.press("Escape");
    await expect(panel).not.toBeVisible();
    await expect(marker).toBeFocused();
    await marker.press("Enter");
    await expect(panel).toBeVisible();
    await panel
      .getByRole("button", { name: "Revisar parede 2 na Planta" })
      .click();
    await expect(panel).not.toBeVisible();
    await expect(
      page.getByLabel("Altura da parede", { exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const path = "/src/state/store.ts";
          const s = (await import(path)).useStore.getState();
          return {
            mode: s.mode,
            selected: s.select,
            highlight: s.diagnosticWalls,
          };
        }),
      )
      .toEqual({
        mode: "plan",
        selected: d.model.walls[1].id,
        highlight: d.model.walls.map((w) => w.id).sort(),
      });
    expect(await inspectionSnapshot(page)).toEqual(before);
  },
);

test(
  "marcador reúne ocorrências, indica outra fiada e permite consulta em somente leitura",
  { tag: "@interface" },
  async ({ page }) => {
    await openMarkerProject(page);
    await page.evaluate(async () => {
      const path = "/src/state/store.ts";
      const { useStore } = await import(path);
      const s = useStore.getState();
      const d = s.doc.generationState.diagnostics.find(
        (d: { code: string }) => d.code === "overlap",
      );
      useStore.setState({
        readonly: true,
        doc: {
          ...s.doc,
          generationState: {
            ...s.doc.generationState,
            diagnostics: [d, { ...d, course: 3 }],
          },
        },
      });
    });
    const before = await inspectionSnapshot(page);
    const marker = page.getByRole("button", {
      name: /Pendências no local.*2 ocorrência/,
    });
    const panel = page.getByRole("dialog", { name: "Detalhes da pendência" });
    await marker.click();
    await expect(panel).toContainText("diferente da fiada atual (1)");
    await expect(panel.getByRole("button", { name: /^Ver fiada/ })).toHaveCount(
      2,
    );
    await panel
      .getByRole("button", { name: "Ver fiada 3", exact: true })
      .click();
    await expect(
      page.getByLabel("Número da fiada", { exact: true }),
    ).toHaveValue("3");
    await expect(panel).not.toBeVisible();
    expect(await inspectionSnapshot(page)).toEqual(before);
    await marker.click();
    await page.getByLabel("Número da fiada", { exact: true }).fill("2");
    await expect(panel).not.toBeVisible();
    await page.getByLabel("Número da fiada", { exact: true }).fill("3");
    await expect(panel).not.toBeVisible();
    await page.evaluate(async () => {
      const path = "/src/state/store.ts";
      (await import(path)).useStore.setState({ busy: true });
    });
    await expect(marker).toBeDisabled();
  },
);

test(
  "T-020 localiza o par sobreposto e mantém contornos na Fiada",
  { tag: "@interface" },
  async ({ page }, testInfo) => {
    await page.evaluate(() => {
      type Row = {
        color: string;
        dash: number[];
        width: number;
        height: number;
      };
      const contexts = new Map<HTMLCanvasElement, Row[]>();
      const paths = new WeakMap<CanvasRenderingContext2D, number[][]>();
      const proto = CanvasRenderingContext2D.prototype;
      const clear = proto.clearRect,
        begin = proto.beginPath,
        rect = proto.rect,
        strokeRect = proto.strokeRect,
        stroke = proto.stroke;
      proto.clearRect = function (...args) {
        contexts.set(this.canvas, []);
        return clear.apply(this, args);
      };
      proto.beginPath = function () {
        paths.set(this, []);
        return begin.call(this);
      };
      proto.rect = function (...args) {
        const entries = paths.get(this) ?? [];
        entries.push(args);
        paths.set(this, entries);
        return rect.apply(this, args);
      };
      // Wall contours use the immediate Canvas API; Konva Rect uses paths.
      proto.strokeRect = function (...args) {
        const entries = contexts.get(this.canvas) ?? [];
        entries.push({
          color: String(this.strokeStyle),
          dash: this.getLineDash(),
          width: args[2],
          height: args[3],
        });
        contexts.set(this.canvas, entries);
        return strokeRect.apply(this, args);
      };
      proto.stroke = function (path?: Path2D) {
        const entries = contexts.get(this.canvas) ?? [];
        for (const r of paths.get(this) ?? [])
          entries.push({
            color: String(this.strokeStyle),
            dash: this.getLineDash(),
            width: r[2],
            height: r[3],
          });
        contexts.set(this.canvas, entries);
        return Reflect.apply(stroke, this, path ? [path] : []);
      };
      Object.assign(window, {
        drawnRectangles: () =>
          [...contexts]
            .filter(([canvas]) => canvas.isConnected)
            .flatMap(([, rows]) => rows),
      });
    });
    let d = createProject("Diagnóstico T-020", {
      length: 2500,
      width: 1250,
      height: 700,
    });
    d = addFloor(d, { name: "Superior", level: 28000, defaultHeight: 28000 });
    d.project.channelLevels = [];
    d.project.groutSettings = defaultGroutSettings(false);
    const floor = d.model.floors[0].id;
    const wall = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      height = 2100,
    ) => makeWall({ x: ax, y: ay }, { x: bx, y: by }, 1250, floor, height, 1)!;
    d.model.walls = [
      wall(0, 20000, 15000, 20000),
      wall(13750, 20000, 40000, 20000, 1400),
      wall(13750, 0, 13750, 21250),
      wall(50000, 0, 60000, 0),
    ];
    d.model.walls.push({
      ...d.model.walls[0],
      id: crypto.randomUUID(),
      floorId: d.model.floors[1].id,
    });
    d.model.openings.push({
      id: crypto.randomUUID(),
      wallId: d.model.walls[0].id,
      kind: "door",
      offset: 2500,
      width: 5000,
      base: 0,
      height: 700,
    });
    await page.getByTestId("import-file").setInputFiles({
      name: "sobreposicao.ecovit",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(d)),
    });
    await expect(page.getByRole("status")).toContainText("Salvo");
    await page.getByRole("button", { name: "Fiada", exact: true }).click();
    const diagnostic = page
      .getByRole("button")
      .filter({ hasText: "Paredes colineares sobrepostas" });
    await expect(diagnostic).toContainText("paredes 1 e 2");
    await expect(diagnostic).toContainText("3 paredes conectadas");
    await diagnostic.click();
    const rectangles = () =>
      page.evaluate(() =>
        (
          window as unknown as {
            drawnRectangles: () => {
              color: string;
              dash: number[];
              width: number;
              height: number;
            }[];
          }
        ).drawnRectangles(),
      );
    await expect
      .poll(
        async () =>
          (await rectangles()).filter(
            (r) => r.color === "#637969" && r.dash.join() === "4,3",
          ).length,
      )
      .toBe(4);
    await expect
      .poll(
        async () =>
          (await rectangles()).filter((r) => r.color === "#bd4930").length,
      )
      .toBe(2);
    await expect
      .poll(
        async () =>
          (await rectangles()).filter((r) => r.color === "#b74430").length,
      )
      .toBe(1);
    const drawing = page.getByTestId("drawing"),
      box = (await drawing.boundingBox())!;
    const camera = JSON.parse((await drawing.getAttribute("data-camera"))!);
    expect(camera.x + 14375 * camera.scale).toBeCloseTo(box.width / 2, 0);
    expect(camera.y + 20625 * camera.scale).toBeCloseTo(box.height / 2, 0);
    await drawing.screenshot({
      path: testInfo.outputPath("fiada-suspensa.png"),
    });
    await page.getByLabel("Número da fiada", { exact: true }).fill("3");
    await page.getByLabel("Número da fiada", { exact: true }).press("Enter");
    await expect
      .poll(
        async () =>
          (await rectangles()).filter(
            (r) => r.color === "#637969" && r.dash.join() === "4,3",
          ).length,
      )
      .toBe(3);
    await expect
      .poll(
        async () =>
          (await rectangles()).filter((r) => r.color === "#b74430").length,
      )
      .toBe(0);
    await page
      .getByLabel("Pavimento", { exact: true })
      .selectOption(d.model.floors[1].id);
    await expect
      .poll(
        async () =>
          (await rectangles()).filter(
            (r) => r.color === "#637969" && r.dash.join() === "4,3",
          ).length,
      )
      .toBe(1);
    await expect
      .poll(
        async () =>
          (await rectangles()).filter((r) => r.color === "#b74430").length,
      )
      .toBe(0);
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Baixar projeto" }).click();
    const saved = JSON.parse(
      await readFile((await (await pending).path())!, "utf8"),
    );
    expect(saved.model).toEqual(d.model);
    expect(
      saved.generated.floors[0].courses[0].pieces.every(
        (p: { wallIds: string[] }) => p.wallIds.includes(d.model.walls[3].id),
      ),
    ).toBe(true);
  },
);
