import { test, expect, type Page } from "./auth";
import { createProject, makeWall } from "../../src/domain/project";
import type { Roof } from "../../src/domain/roofs";

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const file = "/src/state/store.ts";
    const { useStore } = await import(file);
    const s = useStore.getState();
    return {
      doc: s.doc,
      history: s.history.past.length,
      mode: s.mode,
      active: s.activeFloorId,
      readonly: s.readonly,
    };
  });
}
async function load(
  page: Page,
  withRoofs = false,
  roofOverrides: Partial<Roof> = {},
) {
  const d = createProject("Telhados T-046", {
      length: 2500,
      width: 1250,
      height: 700,
    }),
    floor = d.model.floors[0];
  d.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 40000, y: 0 }, 1250, floor.id, 28000, 1)!,
  ];
  if (withRoofs) {
    const roof: Roof = {
      id: crypto.randomUUID(),
      floorId: floor.id,
      name: "Casa",
      x: 0,
      y: 0,
      width: 40000,
      depth: 30000,
      kind: "hip",
      orientation: "auto",
      height: 30000,
      pitch: 2500,
      eaves: { left: 0, right: 8000, top: 4000, bottom: 2000 },
      ...roofOverrides,
    };
    d.model.roofs = [
      roof,
      {
        ...structuredClone(roof),
        id: crypto.randomUUID(),
        name: "Varanda",
        x: 10000,
        width: 20000,
      },
    ];
  }
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "telhado.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  return d;
}
async function draw(page: Page) {
  await page
    .getByRole("button", { name: "Criar telhado", exact: true })
    .click();
  const box = await page.getByTestId("roof-canvas").boundingBox();
  await page.mouse.click(box!.x + 180, box!.y + 180);
  await page.mouse.move(box!.x + 500, box!.y + 400);
  await page.mouse.click(box!.x + 500, box!.y + 400);
}
async function saved(page: Page) {
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
}
async function screenPoint(page: Page, x: number, y: number) {
  return page.getByTestId("roof-canvas").evaluate(
    (svg, point) => {
      const p = (svg as SVGSVGElement).createSVGPoint();
      p.x = point.x;
      p.y = point.y;
      const screen = p.matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
      return { x: screen.x, y: screen.y };
    },
    { x, y },
  );
}
test("T-046 painel harmoniza direção, beirais e ações compactas @interface", async ({
  page,
}) => {
  await load(page, true, { kind: "shed", orientation: "right" });
  const before = await snapshot(page);
  const panel = page.getByRole("complementary", {
    name: "Propriedades do telhado",
  });
  await panel.getByLabel("Telhado selecionado").selectOption({ index: 1 });
  const geometry = panel.getByRole("region", { name: "Geometria do telhado" });
  for (const width of [1366, 900]) {
    await page.setViewportSize({ width, height: 768 });
    await geometry.scrollIntoViewIfNeeded();
    const boxes = await Promise.all(
      ["Esquerdo", "Direito", "Superior", "Inferior"].map((name) =>
        geometry.getByRole("button", { name, exact: true }).boundingBox(),
      ),
    );
    expect(
      boxes.every(
        (box) =>
          box!.width === boxes[0]!.width && box!.height === boxes[0]!.height,
      ),
    ).toBe(true);
    expect(boxes[0]!.y).toBe(boxes[1]!.y);
    expect(boxes[2]!.y).toBe(boxes[3]!.y);
    expect(boxes[0]!.x).toBe(boxes[2]!.x);
    await panel.screenshot({ path: `.tools/roof-panel-geometry-${width}.png` });
    const apply = panel.getByRole("button", {
      name: "Aplicar alterações",
      exact: true,
    });
    await apply.scrollIntoViewIfNeeded();
    const actions = await Promise.all(
      ["Cancelar", "Girar 90°", "Duplicar", "Excluir"].map((name) =>
        panel.getByRole("button", { name, exact: true }).boundingBox(),
      ),
    );
    expect(
      actions.every(
        (box) => box!.y === actions[0]!.y && box!.height === actions[0]!.height,
      ),
    ).toBe(true);
    for (let i = 1; i < actions.length; i++)
      expect(actions[i]!.x).toBeGreaterThanOrEqual(
        actions[i - 1]!.x + actions[i - 1]!.width,
      );
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
    await panel.screenshot({ path: `.tools/roof-panel-actions-${width}.png` });
  }
  await geometry.getByRole("button", { name: "Esquerdo", exact: true }).click();
  await expect(
    geometry.getByRole("button", { name: "Esquerdo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    panel.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeEnabled();
  await panel.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(
    geometry.getByRole("button", { name: "Direito", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await panel.getByRole("button", { name: "Girar 90°", exact: true }).click();
  await expect(
    panel.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeEnabled();
  await panel.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect(await snapshot(page)).toEqual(before);
});
test("T-046 ajuda lateral e mensagens contextuais compactas @interface", async ({
  page,
}) => {
  await load(page);
  const before = await snapshot(page);
  const canvas = page.getByTestId("roof-canvas");
  const status = canvas
    .locator("..")
    .getByRole("status", { includeHidden: true });
  await expect(status).toBeEmpty();
  await expect(status).toBeHidden();
  const panel = page.getByRole("complementary", {
    name: "Propriedades do telhado",
  });
  const help = panel
    .locator("details")
    .filter({ hasText: "Como usar o editor" });
  await expect(help).not.toHaveAttribute("open", "");
  await help.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(
    help.getByText(/A base do telhado aparece tracejada/),
  ).toBeVisible();
  await expect(help.getByText(/Roda do mouse: zoom/)).toBeVisible();
  await page
    .getByRole("button", { name: "Criar telhado", exact: true })
    .click();
  await expect(status).toHaveText("Marque o primeiro canto da base.");
  const messageBox = (await status.boundingBox())!;
  const canvasBox = (await canvas.boundingBox())!;
  expect(messageBox.width).toBeLessThan(canvasBox.width / 2);
  await page.mouse.click(canvasBox.x + 200, canvasBox.y + 180);
  await expect(status).toHaveText("Marque o canto oposto da base.");
  await page.getByRole("button", { name: "Selecionar", exact: true }).click();
  await expect(status).toBeEmpty();
  await expect(status).toBeHidden();
  await expect(
    page.getByRole("group", { name: "Zoom dos telhados" }),
  ).toBeVisible();
  expect(await snapshot(page)).toEqual(before);
});
test("T-046 ferramentas e propriedades no padrão de Planta @interface", async ({
  page,
}) => {
  await load(page, true);
  const before = await snapshot(page);
  const tools = page.getByRole("group", {
    name: "Ferramentas do editor",
    exact: true,
  });
  const roofTools = tools.getByRole("group", {
    name: "Ferramentas de telhado",
  });
  const canvas = page.getByTestId("roof-canvas");
  await expect(
    roofTools.getByRole("button", { name: /Enquadrar/ }),
  ).toHaveCount(0);
  const zoomControls = page.getByRole("group", { name: "Zoom dos telhados" });
  const view = () =>
    canvas.evaluate((node) => {
      const svg = node as SVGSVGElement;
      // SVGAnimatedRect exposes float32 values; use the authored camera coordinates.
      const [x, y, width, height] = svg
        .getAttribute("viewBox")!
        .split(/\s+/)
        .map(Number);
      return {
        scale: svg.clientWidth / width,
        x: x + width / 2,
        y: y + height / 2,
      };
    });
  const initialView = await view();
  await zoomControls.getByRole("button", { name: "Ampliar zoom" }).click();
  const enlarged = await view();
  expect(enlarged.scale / initialView.scale).toBeCloseTo(1.2, 6);
  expect(enlarged.x).toBeCloseTo(initialView.x, 5);
  expect(enlarged.y).toBeCloseTo(initialView.y, 5);
  await expect(zoomControls).toContainText(
    `${Math.round((enlarged.scale / 0.012) * 100)}%`,
  );
  await zoomControls.getByRole("button", { name: "Reduzir zoom" }).click();
  expect((await view()).scale).toBeCloseTo(initialView.scale, 6);
  await expect(
    roofTools.getByRole("button", { name: "Selecionar", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    roofTools.getByRole("button", { name: "Criar telhado", exact: true }),
  ).toBeVisible();
  await expect(
    roofTools.getByLabel("Paredes e laje de referência"),
  ).toBeChecked();
  expect(
    (await roofTools.boundingBox())!.y +
      (await roofTools.boundingBox())!.height,
  ).toBeLessThanOrEqual((await canvas.boundingBox())!.y);
  const grid = await canvas.evaluate((node) => {
    const svg = node as SVGSVGElement;
    const step = Number(svg.querySelector("pattern")!.getAttribute("width"));
    return {
      spacing: step * svg.getScreenCTM()!.a,
      background: getComputedStyle(svg.parentElement!).backgroundColor,
    };
  });
  expect(grid.spacing).toBeGreaterThanOrEqual(9);
  expect(grid.background).toBe("rgb(248, 250, 245)");
  const panel = page.getByRole("complementary", {
    name: "Propriedades do telhado",
    exact: true,
  });
  await panel.getByLabel("Telhado selecionado").selectOption({ index: 1 });
  await expect(
    panel.getByRole("region", { name: "Identificação e base" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("region", { name: "Geometria do telhado" }),
  ).toBeVisible();
  const width = (await panel.boundingBox())!.width;
  await page.screenshot({ path: ".tools/roof-camera/layout-selected.png" });
  await panel.getByRole("button", { name: "Recolher propriedades" }).click();
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "Propriedades", exact: true }).click();
  await expect(panel.getByLabel("Nome do telhado")).toHaveValue("Casa");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await expect(roofTools).toHaveCount(0);
  expect(
    (await page
      .getByRole("complementary", { name: "Propriedades", exact: true })
      .boundingBox())!.width,
  ).toBe(width);
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(panel.getByLabel("Nome do telhado")).toHaveValue("Casa");
  await page.setViewportSize({ width: 900, height: 680 });
  await panel
    .getByRole("region", { name: "Prévia de perfil" })
    .scrollIntoViewIfNeeded();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await expect(
    page
      .getByRole("group", { name: "Zoom dos telhados" })
      .getByRole("button", { name: "Enquadrar", exact: true }),
  ).toBeVisible();
  const zoomBox = (await zoomControls.boundingBox())!;
  const canvasBox = (await canvas.boundingBox())!;
  expect(zoomBox.x + zoomBox.width).toBeLessThanOrEqual(
    canvasBox.x + canvasBox.width,
  );
  expect(zoomBox.y + zoomBox.height).toBeLessThanOrEqual(
    canvasBox.y + canvasBox.height,
  );
  expect(zoomBox.y).toBeGreaterThan(canvasBox.y + canvasBox.height / 2);
  const controls = await roofTools.locator(":scope > *").evaluateAll((nodes) =>
    nodes.map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    }),
  );
  for (let i = 0; i < controls.length; i++) {
    expect(controls[i].left).toBeGreaterThanOrEqual(0);
    for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i],
        b = controls[j];
      expect(
        a.right <= b.left ||
          b.right <= a.left ||
          a.bottom <= b.top ||
          b.bottom <= a.top,
      ).toBe(true);
    }
  }
  await page.screenshot({ path: ".tools/roof-camera/layout-narrow.png" });
  expect(await snapshot(page)).toEqual(before);
});
test(
  "T-046 nomes afastados das setas e proporcionais ao zoom dos ambientes",
  { tag: "@interface" },
  async ({ page }) => {
    await load(page, true, {
      kind: "shed",
      orientation: "right",
      x: -10000,
      y: 10000,
    });
    await page.evaluate(() => document.fonts.ready);
    const before = await snapshot(page);
    const canvas = page.getByTestId("roof-canvas");
    const labels = canvas.locator("[data-roof-label]");
    const initial = await labels.evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect();
        const arrows = Array.from(
          (node as SVGTextElement).ownerSVGElement!.querySelectorAll(
            `[data-roof-id="${node.getAttribute("data-roof-label")}"] [data-roof-arrow]`,
          ),
        ).map((a) => a.getBoundingClientRect().top);
        return {
          width: box.width,
          height: box.height,
          bottom: box.bottom,
          arrowTop: Math.min(...arrows),
          family: getComputedStyle(node).fontFamily,
          aboveRoofs: Array.from(
            (node as SVGTextElement).ownerSVGElement!.querySelectorAll(
              "[data-roof-id]",
            ),
          ).every((roof) =>
            Boolean(
              roof.compareDocumentPosition(node) &
              Node.DOCUMENT_POSITION_FOLLOWING,
            ),
          ),
          fontSize: Number(node.getAttribute("font-size")),
          emPixels:
            Number(node.getAttribute("font-size")) *
            (node as SVGGraphicsElement).getScreenCTM()!.a,
        };
      }),
    );
    expect(initial).toHaveLength(2);
    for (const item of initial) {
      expect(item.bottom).toBeLessThan(item.arrowTop);
      expect(item.family).toContain("IBM Plex Sans");
      expect(item.aboveRoofs).toBe(true);
      expect(item.fontSize).toBeCloseTo(16 / (0.012 * 0.61), 6);
    }
    await canvas.hover();
    await page.mouse.wheel(0, -100);
    await expect
      .poll(async () =>
        labels.first().evaluate((node) => node.getBoundingClientRect().width),
      )
      .toBeGreaterThan(initial[0].width);
    const zoomed = await labels.evaluateAll((nodes) =>
      nodes.map((node) => ({
        width: node.getBoundingClientRect().width,
        height: node.getBoundingClientRect().height,
        emPixels:
          Number(node.getAttribute("font-size")) *
          (node as SVGGraphicsElement).getScreenCTM()!.a,
        bottom: node.getBoundingClientRect().bottom,
        arrowTop: Math.min(
          ...Array.from(
            (node as SVGTextElement).ownerSVGElement!.querySelectorAll(
              `[data-roof-id="${node.getAttribute("data-roof-label")}"] [data-roof-arrow]`,
            ),
          ).map((a) => a.getBoundingClientRect().top),
        ),
      })),
    );
    for (let i = 0; i < zoomed.length; i++) {
      expect(zoomed[i].width / initial[i].width).toBeCloseTo(1.1, 3);
      // Glyph ink boxes are snapped by the font renderer; the em transform is exact.
      expect(zoomed[i].emPixels / initial[i].emPixels).toBeCloseTo(1.1, 6);
      expect(zoomed[i].height).toBeGreaterThan(initial[i].height);
      expect(zoomed[i].bottom).toBeLessThan(zoomed[i].arrowTop);
    }
    await canvas.screenshot({ path: ".tools/roof-labels/labels.png" });
    expect(await snapshot(page)).toEqual(before);
  },
);

test(
  "T-046 compartilha câmera entre Planta, Fiada e Telhado",
  { tag: "@fluxo" },
  async ({ page }) => {
    await load(page, true);
    const before = await snapshot(page);
    async function view(roof: boolean) {
      return page
        .getByTestId(roof ? "roof-canvas" : "drawing")
        .evaluate((node, isRoof) => {
          if (isRoof) {
            const svg = node as SVGSVGElement;
            const box = svg.viewBox.baseVal;
            return {
              scale: svg.getScreenCTM()!.a,
              centerX: box.x + box.width / 2,
              centerY: box.y + box.height / 2,
            };
          }
          const camera = JSON.parse(node.getAttribute("data-camera")!);
          const box = node.getBoundingClientRect();
          return {
            scale: camera.scale as number,
            centerX: (box.width / 2 - camera.x) / camera.scale,
            centerY: (box.height / 2 - camera.y) / camera.scale,
          };
        }, roof);
    }
    async function same(
      roof: boolean,
      expected: Awaited<ReturnType<typeof view>>,
    ) {
      await expect
        .poll(async () => {
          const actual = await view(roof);
          return Math.max(
            Math.abs(actual.scale - expected.scale),
            Math.abs(actual.centerX - expected.centerX),
            Math.abs(actual.centerY - expected.centerY),
          );
        })
        .toBeLessThan(0.01);
    }
    const original = await view(true);
    await page.getByRole("button", { name: "Planta", exact: true }).click();
    await same(false, original);
    const plan = page.getByTestId("drawing");
    await plan.hover();
    await page.mouse.wheel(0, -120);
    await expect
      .poll(async () => (await view(false)).scale)
      .toBeGreaterThan(original.scale);
    let box = (await plan.boundingBox())!;
    await page.mouse.move(box.x + 250, box.y + 220);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(box.x + 320, box.y + 185, { steps: 3 });
    await page.mouse.up({ button: "middle" });
    const fromPlan = await view(false);
    await page.getByRole("button", { name: "Fiada", exact: true }).click();
    await same(false, fromPlan);
    await page.getByRole("button", { name: "Telhado", exact: true }).click();
    await same(true, fromPlan);
    const roof = page.getByTestId("roof-canvas");
    await roof.hover();
    await page.mouse.wheel(0, -120);
    await expect
      .poll(async () => (await view(true)).scale)
      .toBeGreaterThan(fromPlan.scale);
    box = (await roof.boundingBox())!;
    await page.mouse.move(box.x + 250, box.y + 220);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(box.x + 290, box.y + 250, { steps: 3 });
    await page.mouse.up({ button: "middle" });
    const fromRoof = await view(true);
    await page.getByRole("button", { name: "Planta", exact: true }).click();
    await same(false, fromRoof);
    await page.getByRole("button", { name: "Fiada", exact: true }).click();
    await same(false, fromRoof);
    await page.getByRole("button", { name: "Telhado", exact: true }).click();
    await same(true, fromRoof);
    await page.setViewportSize({ width: 1100, height: 760 });
    await same(true, fromRoof);
    expect(await snapshot(page)).toEqual(before);
    await page.reload();
    await page
      .getByRole("button")
      .filter({ hasText: "Telhados T-046 (cópia)" })
      .click();
    await same(false, fromRoof);
    await page.getByRole("button", { name: "Telhado", exact: true }).click();
    await same(true, fromRoof);
  },
);

test(
  "T-046 enquadrar inclui os nomes de telhados pequenos",
  { tag: "@interface" },
  async ({ page }) => {
    await load(page, true, {
      kind: "hip",
      orientation: "auto",
      width: 10000,
      depth: 10000,
      eaves: { left: 0, right: 0, top: 0, bottom: 0 },
    });
    const doc = (await snapshot(page)).doc;
    await page
      .getByLabel("Telhado selecionado", { exact: true })
      .selectOption(doc.model.roofs[1].id);
    await page.getByRole("button", { name: "Excluir", exact: true }).click();
    await saved(page);
    const before = await snapshot(page);
    await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
    const canvas = page.getByTestId("roof-canvas");
    const label = canvas.locator("[data-roof-label]");
    await expect(label).toHaveCount(1);
    const inside = await label.evaluate((node) => {
      const box = node.getBoundingClientRect(),
        viewport = (
          node as SVGTextElement
        ).ownerSVGElement!.getBoundingClientRect();
      return (
        box.left >= viewport.left &&
        box.right <= viewport.right &&
        box.top >= viewport.top &&
        box.bottom <= viewport.bottom
      );
    });
    expect(inside).toBe(true);
    expect(await snapshot(page)).toEqual(before);
  },
);

test("T-046 revisão de alças de uma água e precisão após giro @fluxo", async ({
  page,
}) => {
  await load(page, true, {
    kind: "shed",
    orientation: "left",
    y: 10000,
    width: 40001,
  });
  const id = (await snapshot(page)).doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  // The orientation marks must not steal the corner handle of a confirmed shed roof.
  const a = await screenPoint(page, 0, 10000),
    b = await screenPoint(page, 1250, 11250);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 3 });
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id).x,
    )
    .toBe(1250);
  await saved(page);
  await page.getByRole("button", { name: "Girar 90°", exact: true }).click();
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await saved(page);
  const r = (await snapshot(page)).doc.model.roofs.find(
    (r: Roof) => r.id === id,
  );
  expect(r.x % 1).not.toBe(0);
  const opposite = { x: r.x + r.width, y: r.y + r.depth };
  const start = await screenPoint(page, r.x, r.y),
    end = await screenPoint(
      page,
      Math.floor((r.x - 2500) / 1250) * 1250,
      Math.floor((r.y - 2500) / 1250) * 1250,
    );
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 3 });
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.roofs.find((n: Roof) => n.id === id)
          .width,
    )
    .toBeGreaterThan(r.width);
  await saved(page);
  const resized = (await snapshot(page)).doc.model.roofs.find(
    (r: Roof) => r.id === id,
  );
  expect(resized.x + resized.width).toBe(opposite.x);
  expect(resized.y + resized.depth).toBe(opposite.y);
  expect(Number.isInteger(resized.width)).toBe(true);
  expect(Number.isInteger(resized.depth)).toBe(true);
  expect(resized.eaves).toEqual(r.eaves);
});
test("T-046 revisão de deslocamento curto e Escape durante navegação da câmera @fluxo", async ({
  page,
}) => {
  await load(page, true, { y: 10000 });
  const initial = await snapshot(page),
    id = initial.doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  const start = await screenPoint(page, 600, 20000),
    end = await screenPoint(page, 1000, 20000);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 3 });
  await page.mouse.up();
  await saved(page);
  expect((await snapshot(page)).doc.model.roofs).toEqual(
    initial.doc.model.roofs,
  );
  expect((await snapshot(page)).history).toBe(initial.history);
  const canvas = page.getByTestId("roof-canvas"),
    box = await canvas.boundingBox();
  await page.mouse.move(box!.x + 400, box!.y + 300);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(box!.x + 430, box!.y + 320);
  await page.keyboard.press("Escape");
  const view = await canvas.getAttribute("viewBox");
  await page.mouse.move(box!.x + 470, box!.y + 350);
  await expect(canvas).toHaveAttribute("viewBox", view!);
  await page.mouse.up({ button: "middle" });
  expect((await snapshot(page)).history).toBe(initial.history);
});
test("T-046 revisão de rascunho antes da conta e prévia inválida @fluxo", async ({
  page,
}) => {
  await load(page, true);
  const id = (await snapshot(page)).doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await page
    .getByLabel("Nome do telhado", { exact: true })
    .fill("Casa revisada");
  await page.getByRole("button", { name: "Conta", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Alterações do telhado", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('dialog[aria-labelledby="account-title"]'),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Casa revisada",
  );
  await page.getByRole("button", { name: "Conta", exact: true }).click();
  await page
    .getByRole("button", { name: "Aplicar e continuar", exact: true })
    .click();
  const account = page.locator('dialog[aria-labelledby="account-title"]');
  await expect(account).toBeVisible();
  expect(
    (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id).name,
  ).toBe("Casa revisada");
  await account.getByRole("button", { name: "Fechar", exact: true }).click();
  await page
    .getByLabel("Comprimento da base (cm)", { exact: true })
    .fill("1e999");
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  expect(
    await page
      .getByTestId("roof-canvas")
      .locator("rect")
      .evaluateAll((rects) =>
        rects.every(
          (r) =>
            Number.isFinite(Number(r.getAttribute("width"))) &&
            Number.isFinite(Number(r.getAttribute("height"))),
        ),
      ),
  ).toBe(true);
  expect(
    (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id).width,
  ).toBe(40000);
});
test("T-046 revisão de clique sobreposto com telhado já selecionado @fluxo", async ({
  page,
}) => {
  await load(page, true);
  const initial = await snapshot(page),
    id = initial.doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  const p = await screenPoint(page, 20000, 15000);
  await page.mouse.click(p.x, p.y);
  await expect(
    page.getByRole("heading", { name: "Escolha o telhado", exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).history).toBe(initial.history);
  expect((await snapshot(page)).doc.model.roofs).toEqual(
    initial.doc.model.roofs,
  );
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Varanda/ })
    .click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Varanda",
  );
});
test("T-046 gestos, duplicação, exclusão, câmera e troca de pavimento @fluxo", async ({
  page,
}) => {
  await load(page, true);
  const initial = await snapshot(page),
    id = initial.doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  const canvas = page.getByTestId("roof-canvas");
  let box = await canvas.boundingBox();
  const initialCamera = await canvas.getAttribute("viewBox");
  // Navigation during an unfinished gesture restores the confirmed roof.
  await page.mouse.move(box!.x + 160, box!.y + 240);
  await page.mouse.down();
  await page.mouse.move(box!.x + 200, box!.y + 280, { steps: 3 });
  await page.evaluate(async () => {
    const file = "/src/state/store.ts";
    const { useStore } = await import(file);
    useStore.getState().inspect({ mode: "plan" });
  });
  await page.mouse.up();
  expect((await snapshot(page)).doc.model.roofs).toEqual(
    initial.doc.model.roofs,
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  box = await canvas.boundingBox();
  await expect(canvas).toHaveAttribute("viewBox", initialCamera!);
  // Move the selected roof from its unobstructed left face.
  await page.mouse.move(box!.x + 160, box!.y + 240);
  await page.mouse.down();
  await page.mouse.move(box!.x + 220, box!.y + 300, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id).x,
    )
    .toBe(5000);
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  // Top-left base handle moves while the opposite corner stays fixed.
  const moved = (await snapshot(page)).doc.model.roofs.find(
    (r: Roof) => r.id === id,
  );
  await page.mouse.move(box!.x + 180, box!.y + 160);
  await page.mouse.down();
  await page.mouse.move(box!.x + 150, box!.y + 130, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id)
          .width,
    )
    .toBe(moved.width + 2500);
  const resized = (await snapshot(page)).doc.model.roofs.find(
    (r: Roof) => r.id === id,
  );
  expect(resized.x + resized.width).toBe(moved.x + moved.width);
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await page
    .getByRole("button", { name: "Criar telhado", exact: true })
    .last()
    .click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(3);
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(2);
  await page.getByTestId("roof-canvas").focus();
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(3);
  const camera = await canvas.getAttribute("viewBox");
  await page.mouse.move(box!.x + 300, box!.y + 200);
  await page.mouse.wheel(0, -100);
  await expect(canvas).not.toHaveAttribute("viewBox", camera!);
  const zoomed = await canvas.getAttribute("viewBox");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await expect(canvas).toHaveAttribute("viewBox", zoomed!);
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await page
    .getByLabel("Nome do telhado", { exact: true })
    .fill("Casa editada");
  // Creating a floor must resolve the draft before opening its form.
  await page
    .getByRole("button", { name: "Novo pavimento", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("button", { name: "Descartar e continuar", exact: true })
    .click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  expect((await snapshot(page)).active).toBe(initial.active);
  await page.setViewportSize({ width: 900, height: 680 });
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Casa",
  );
  await page.screenshot({ path: ".tools/t046/editor-900.png" });
});
test("T-046 criação explícita, confirmação conjunta, perfil e arquivo remoto @fluxo", async ({
  page,
}) => {
  await load(page);
  const before = await snapshot(page);
  await draw(page);
  await expect(page.getByLabel("Tipo de telhado", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByLabel("Altura de referência (cm)", { exact: true }),
  ).toHaveValue("");
  await page
    .getByLabel("Comprimento da base (cm)", { exact: true })
    .fill("400");
  await page.getByLabel("Largura da base (cm)", { exact: true }).fill("300");
  await page
    .getByLabel("Tipo de telhado", { exact: true })
    .selectOption("gable");
  await expect(
    page.getByLabel("Direção da cumeeira", { exact: true }),
  ).toHaveValue("");
  await page
    .getByLabel("Direção da cumeeira", { exact: true })
    .selectOption("y");
  await page
    .getByLabel("Altura de referência (cm)", { exact: true })
    .fill("300");
  await page.getByLabel("Inclinação (%)", { exact: true }).fill("25");
  await page
    .getByLabel("Valor para os quatro beirais (cm)", { exact: true })
    .fill("60");
  await page
    .getByRole("button", { name: "Aplicar aos quatro lados", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Perfil X direto", exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).doc.model.roofs).toEqual([]);
  await page
    .getByRole("button", { name: "Criar telhado", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs.length)
    .toBe(1);
  const created = await snapshot(page);
  expect(created.history).toBe(before.history + 1);
  expect(created.doc.generated).toEqual(before.doc.generated);
  expect(created.doc.model.roofs[0]).toMatchObject({
    width: 40000,
    depth: 30000,
    height: 30000,
    pitch: 2500,
    eaves: { left: 6000, right: 6000, top: 6000, bottom: 6000 },
  });
  await page.getByLabel("Beiral esquerdo (cm)", { exact: true }).fill("0");
  await page.getByLabel("Nome do telhado", { exact: true }).focus();
  expect((await snapshot(page)).doc.model.roofs[0].eaves.left).toBe(6000);
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await expect
    .poll(async () => (await snapshot(page)).doc.model.roofs[0].eaves.left)
    .toBe(0);
  const current = await snapshot(page);
  await page
    .getByRole("button", { name: "Inverter observação", exact: true })
    .click();
  await expect(
    page.getByRole("img", { name: "Perfil X invertido", exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).history).toBe(current.history);
  await page.getByLabel("Direção do perfil", { exact: true }).selectOption("y");
  await expect(
    page.getByRole("img", { name: "Perfil Y invertido", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".tools/t046/editor.png" });
  const id = created.doc.model.roofs[0].id;
  await page.reload();
  await page
    .getByRole("button")
    .filter({ hasText: "Telhados T-046 (cópia)" })
    .click();
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await expect(
    page.getByLabel("Beiral esquerdo (cm)", { exact: true }),
  ).toHaveValue("0");
});
test("T-046 rascunhos, sobreposição, tipos, giro, histórico e somente leitura @fluxo", async ({
  page,
}) => {
  await load(page, true);
  const initial = await snapshot(page),
    id = initial.doc.model.roofs[0].id,
    other = initial.doc.model.roofs[1].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await page.getByLabel("Inclinação (%)", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Aplicar e continuar", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  expect((await snapshot(page)).mode).toBe("roof");
  await page.getByLabel("Inclinação (%)", { exact: true }).fill("30");
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(other);
  await page
    .getByRole("button", { name: "Descartar e continuar", exact: true })
    .click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Varanda",
  );
  expect((await snapshot(page)).doc.model.roofs[0].pitch).toBe(2500);
  await page
    .getByLabel("Tipo de telhado", { exact: true })
    .selectOption("shed");
  await page.getByRole("button", { name: "Esquerdo", exact: true }).click();
  await page
    .getByRole("button", { name: "Aplicar alterações", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  const original = (await snapshot(page)).doc.model.roofs.find(
    (r: Roof) => r.id === other,
  );
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: "Girar 90°", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Aplicar alterações", exact: true }),
  ).toBeDisabled();
  expect(
    (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === other),
  ).toEqual(original);
  await page
    .getByLabel("Nome do telhado", { exact: true })
    .fill("Varanda nova");
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await page
    .getByRole("button", { name: "Aplicar e continuar", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Planta", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(other);
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Varanda nova",
  );
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Varanda",
  );
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  await expect(page.getByLabel("Nome do telhado", { exact: true })).toHaveValue(
    "Varanda nova",
  );
  // Click overlapping coverage away from selected handles; selection must be explicit.
  await page.getByRole("button", { name: "Selecionar", exact: true }).click();
  const box = await page.getByTestId("roof-canvas").boundingBox();
  await page.mouse.click(box!.x + 360, box!.y + 280);
  await expect(
    page.getByRole("heading", { name: "Escolha o telhado", exact: true }),
  ).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: /Casa/ }).click();
  await page.evaluate(async () => {
    const f = "/src/state/store.ts";
    const { useStore } = await import(f);
    useStore.setState({ readonly: true });
  });
  await expect(
    page.getByLabel("Inclinação (%)", { exact: true }),
  ).toBeDisabled();
  const before = await snapshot(page);
  await page
    .getByRole("button", { name: "Inverter observação", exact: true })
    .click();
  expect((await snapshot(page)).history).toBe(before.history);
});
test("T-046 falha ao aplicar antes de navegar preserva intenção e recuperação @fluxo", async ({
  page,
}) => {
  await load(page, true);
  const initial = await snapshot(page),
    id = initial.doc.model.roofs[0].id;
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(id);
  await page
    .getByLabel("Altura de referência (cm)", { exact: true })
    .fill("320");
  await page.route("**/api/projects/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({
            code: "test_rejection",
            message: "Gravação recusada no teste.",
          }),
        })
      : route.continue(),
  );
  await page.getByRole("button", { name: "Planta", exact: true }).click();
  await page
    .getByRole("button", { name: "Aplicar e continuar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect((await snapshot(page)).mode).toBe("roof");
  expect(
    (await snapshot(page)).doc.model.roofs.find((r: Roof) => r.id === id)
      .height,
  ).toBe(32000);
  await page
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  await expect(
    page.getByLabel("Altura de referência (cm)", { exact: true }),
  ).toHaveValue("320");
  await page.unroute("**/api/projects/*");
  await page
    .getByRole("button", { name: "Tentar novamente", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Altura de referência (cm)", { exact: true }),
  ).toBeEnabled();
  expect((await snapshot(page)).doc.generated).toEqual(initial.doc.generated);
});
