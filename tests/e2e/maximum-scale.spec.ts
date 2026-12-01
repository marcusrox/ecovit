import { test, expect } from "./auth";
import { createProject, makeWall } from "../../src/domain/project";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

test(
  "limites da Planta conservam rótulos ao transladar para coordenadas negativas",
  { tag: "@interface" },
  async ({ page }) => {
    await page.goto("/");
    const result = await page.evaluate(async () => {
      const projectFile = "/src/domain/project.ts",
        compositionFile = "/src/domain/composition.ts",
        sceneFile = "/src/editor/drawing/scene.ts",
        preferencesFile = "/src/state/preferences.ts";
      const { createProject, makeWall } = await import(projectFile);
      const { floorView } = await import(compositionFile);
      const { sceneBounds } = await import(sceneFile);
      const { usePreferences } = await import(preferencesFile);
      await document.fonts.load('400 11px "IBM Plex Sans"');
      const d = createProject("Rótulos", {
        length: 2500,
        width: 1250,
        height: 700,
      });
      d.model.walls = [
        makeWall(
          { x: 10000, y: 10000 },
          { x: 90000, y: 10000 },
          1250,
          d.model.floors[0].id,
          28000,
          1,
        ),
      ];
      d.model.openings = Array.from({ length: 10 }, (_, i) => ({
        id: crypto.randomUUID(),
        wallId: d.model.walls[0].id,
        kind: "door",
        offset: 20000 + i * 1250,
        width: 2500,
        base: 0,
        height: 21000,
      }));
      const measure = () =>
        sceneBounds(
          {
            doc: floorView(d, d.model.floors[0].id),
            mode: "plan",
            course: 1,
            labels: {
              ...usePreferences.getState().labels,
              wall: true,
              door: true,
            },
            furniture: false,
            terrain: false,
            image: false,
          },
          document.createElement("canvas").getContext("2d")!,
        );
      const before = measure(),
        delta = -3_000_000;
      for (const w of d.model.walls) {
        w.a.x += delta;
        w.a.y += delta;
        w.b.x += delta;
        w.b.y += delta;
      }
      return { before, after: measure(), delta };
    });
    expect(result.after.width).toBeCloseTo(result.before.width, 5);
    expect(result.after.height).toBeCloseTo(result.before.height, 5);
    expect(result.after.x - result.before.x).toBeCloseTo(result.delta, 5);
    expect(result.after.y - result.before.y).toBeCloseTo(result.delta, 5);
  },
);

for (const content of ["plan", "course", "both", "construction"] as const) {
  test(
    `Máxima exporta ${content} centralizado com escala por página e alto detalhe`,
    { tag: "@fluxo" },
    async ({ page }) => {
      await page.addInitScript(() => {
        const harness = { headers: [] as string[], svgs: [] as string[] };
        (window as unknown as { maximumPdf: typeof harness }).maximumPdf =
          harness;
        const text = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (
          this: CanvasRenderingContext2D,
          ...args: Parameters<typeof text>
        ) {
          if (args[0].includes("Escala")) harness.headers.push(args[0]);
          return text.apply(this, args);
        };
        const url = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (object) => {
          if (object instanceof Blob && object.type.startsWith("image/svg+xml"))
            void object.text().then((s) => harness.svgs.push(s));
          return url(object);
        };
      });
      const doc = createProject("Máxima: desenhos de tamanhos diferentes", {
        length: 2500,
        width: 1250,
        height: 700,
      });
      const floorId = doc.model.floors[0].id;
      doc.model.walls = [
        makeWall({ x: 0, y: 0 }, { x: 80000, y: 0 }, 1250, floorId, 28000, 1)!,
        makeWall(
          { x: 10000, y: 150000 },
          { x: 20000, y: 150000 },
          1250,
          floorId,
          14000,
          1,
        )!,
        makeWall(
          { x: 0, y: 70000 },
          { x: 150000, y: 70000 },
          1250,
          floorId,
          7000,
          1,
        )!,
      ];
      doc.project.channelLevels = [{ id: crypto.randomUUID(), top: 21000 }];
      doc.model.floors[0].groutMode = "reinforced";
      doc.model.floors[0].channelReinforcement = {
        enabled: true,
        count: 2,
        diameter: 100,
      };
      await page.goto("/");
      await page.getByTestId("import-file").setInputFiles({
        name: "maximum.ecovit",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(doc)),
      });
      await expect(page.getByRole("status")).toContainText("Salvo", {
        timeout: 60000,
      });
      const snapshot = () =>
        page.evaluate(async () => {
          const file = "/src/state/store.ts";
          const { useStore } = await import(file);
          const s = useStore.getState();
          return JSON.stringify({
            doc: s.doc,
            history: s.history,
            select: s.select,
            mode: s.mode,
            course: s.course,
            activeFloorId: s.activeFloorId,
          });
        });
      const before = await snapshot();
      await page
        .getByRole("button", { name: "Exportar desenhos", exact: true })
        .click();
      const dialog = page.getByRole("dialog", {
        name: "Exportar desenhos em PDF",
      });
      await dialog
        .getByRole("combobox", { name: "Conteúdo", exact: true })
        .selectOption(content);
      if (content === "plan" || content === "both")
        await dialog
          .getByRole("combobox", { name: "Escala da planta", exact: true })
          .selectOption("maximum");
      if (content === "course" || content === "both") {
        await dialog
          .getByRole("combobox", { name: "Selecionar fiadas", exact: true })
          .selectOption(content === "course" ? "range" : "current");
        if (content === "course") {
          await dialog
            .getByRole("textbox", { name: "Fiada inicial", exact: true })
            .fill("20");
          await dialog
            .getByRole("textbox", { name: "Fiada final", exact: true })
            .fill("21");
        } else
          await dialog
            .getByRole("textbox", { name: "Número da fiada", exact: true })
            .fill("30");
        await dialog
          .getByRole("combobox", { name: "Escala das fiadas", exact: true })
          .selectOption("maximum");
      }
      if (content === "construction")
        await dialog
          .getByRole("combobox", {
            name: "Escala das vistas construtivas",
            exact: true,
          })
          .selectOption("maximum");
      await expect(dialog).toContainText(
        "A escala utilizada é indicada em cada página",
      );
      await dialog
        .getByRole("button", { name: "Gerar PDF", exact: true })
        .click();
      const download = dialog.getByRole("button", {
        name: "Baixar PDF",
        exact: true,
      });
      await expect(download).toBeEnabled({ timeout: 30000 });
      const event = page.waitForEvent("download");
      await download.click();
      const file = await event;
      const pdf = await PDFDocument.load(await readFile((await file.path())!));
      expect(pdf.getPageCount()).toBe(
        content === "construction"
          ? 3
          : content === "both" || content === "course"
            ? 2
            : 1,
      );
      await file.saveAs(`.tools/pdf-maximum/${content}.pdf`);
      await dialog.screenshot({ path: `.tools/pdf-maximum/${content}.png` });
      const details = await page.evaluate(() => {
        const h = (
          window as unknown as {
            maximumPdf: { headers: string[]; svgs: string[] };
          }
        ).maximumPdf;
        const svgs = h.svgs.map((s) =>
          new DOMParser().parseFromString(s, "image/svg+xml"),
        );
        return {
          headers: [
            ...h.headers,
            ...svgs.flatMap((d) =>
              Array.from(d.querySelectorAll("text"))
                .map((t) => t.textContent ?? "")
                .filter((s) => s.includes("Escala")),
            ),
          ],
          courses: svgs.map(
            (d) =>
              Array.from(d.querySelectorAll("text")).filter((t) =>
                /^F\d+$/.test(t.textContent ?? ""),
              ).length,
          ),
          bars: svgs.map(
            (d) =>
              d.querySelectorAll(
                'line[stroke="#234a78"][stroke-dasharray="7 2"]',
              ).length,
          ),
        };
      });
      expect(details.headers).toHaveLength(pdf.getPageCount());
      for (const header of details.headers) {
        expect(header).toContain("Escala aprox. 1:");
        expect(header).toContain("Máxima");
        expect(header).not.toContain("1:maximum");
      }
      if (content === "construction") {
        expect(new Set(details.headers).size).toBe(3);
        expect(details.courses).toEqual([40, 20, 10]);
        expect(details.bars[0]).toBeGreaterThanOrEqual(2);
      }
      if (content === "both" || content === "course")
        expect(details.headers[0].match(/1:[\d.,]+/)?.[0]).not.toEqual(
          details.headers[1].match(/1:[\d.,]+/)?.[0],
        );
      await dialog
        .getByRole("combobox", { name: "Papel", exact: true })
        .selectOption("A3");
      await expect(download).toBeDisabled();
      await dialog
        .getByRole("button", { name: "Cancelar", exact: true })
        .click();
      expect(await snapshot()).toBe(before);
    },
  );
}
