import { test, expect, type Page } from "./auth";
import { createProject, type Project } from "../../src/domain/project";
import { writeFile } from "node:fs/promises";
import { selectElement } from "./element-picker";
import { addRoomLabel } from "../../src/domain/rooms";
import { labelSpacing } from "../../src/editor/label-font";
async function current(page: Page): Promise<Project> {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts";
    return (await import(path)).useStore.getState().doc;
  });
}
async function load(page: Page, withRoom = false) {
  let doc = createProject("T-052 Pisos", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  doc.model.slabs = [
    {
      id: crypto.randomUUID(),
      floorId: doc.model.floors[0].id,
      thickness: 2100,
      contour: [
        { x: 0, y: 0 },
        { x: 40000, y: 0 },
        { x: 40000, y: 30000 },
        { x: 0, y: 30000 },
      ],
      openings: [],
    },
  ];
  if (withRoom) {
    const contour = doc.model.slabs[0].contour;
    doc.model.roomBoundaries = contour.map((a, i) => ({
      id: crypto.randomUUID(),
      floorId: doc.model.floors[0].id,
      a,
      b: contour[(i + 1) % contour.length],
    }));
    doc = addRoomLabel(doc, doc.model.floors[0].id, { x: 20000, y: 15000 }).doc;
  }
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "pisos.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
}
async function clickPoint(page: Page, x: number, y: number) {
  const drawing = page.getByTestId("drawing"),
    box = (await drawing.boundingBox())!,
    camera = JSON.parse((await drawing.getAttribute("data-camera"))!);
  await page.mouse.click(
    box.x + camera.x + x * camera.scale,
    box.y + camera.y + y * camera.scale,
  );
}
async function movePoint(page: Page, x: number, y: number) {
  const drawing = page.getByTestId("drawing"),
    box = (await drawing.boundingBox())!,
    camera = JSON.parse((await drawing.getAttribute("data-camera"))!);
  await page.mouse.move(
    box.x + camera.x + x * camera.scale,
    box.y + camera.y + y * camera.scale,
  );
}
async function draw(
  page: Page,
  points = [
    [0, 0],
    [20000, 0],
    [20000, 30000],
    [0, 30000],
  ],
) {
  await page.getByRole("button", { name: "Piso", exact: true }).click();
  for (const [x, y] of [...points, points[0]]) await clickPoint(page, x, y);
}
async function apply(page: Page) {
  await page.getByRole("button", { name: "Aplicar piso", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
}

test("T-052 criação, contorno, campos, histórico, transporte e cancelamento @fluxo", async ({
  page,
}) => {
  await load(page);
  const before = await current(page);
  await draw(page);
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(1);
  const created = (await current(page)).model.floorFinishes![0];
  expect(created.pieceLength).toBe(4000);
  expect(created.pieceWidth).toBe(4000);
  await expect(
    page.getByLabel("Comprimento da peça", { exact: true }),
  ).toHaveValue("40");
  await expect(page.getByLabel("Largura da peça", { exact: true })).toHaveValue(
    "40",
  );
  await expect(
    page.getByLabel("Espessura do contrapiso", { exact: true }),
  ).toHaveValue("3");
  await expect(
    page.getByLabel("Espessura do piso", { exact: true }),
  ).toHaveValue("2");
  await expect(
    page.getByLabel("Deslocamento de nível", { exact: true }),
  ).toHaveValue("0");
  await expect(
    page.getByText("A espessura do piso inclui o rejunte.", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("60");
  await page.getByLabel("Largura da peça", { exact: true }).fill("30");
  await page
    .getByLabel("Padrão do piso", { exact: true })
    .selectOption("finish-16");
  await apply(page);
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(1);
  const first = (await current(page)).model.floorFinishes![0];
  expect((await current(page)).generated).toEqual(before.generated);
  await page.getByLabel("Deslocamento de nível", { exact: true }).fill("-5");
  await apply(page);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await selectElement(page, first.id);
  await expect(
    page.getByLabel("Deslocamento de nível", { exact: true }),
  ).toHaveValue("0");
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  await selectElement(page, first.id);
  await expect(
    page.getByLabel("Deslocamento de nível", { exact: true }),
  ).toHaveValue("-5");
  await page
    .getByRole("button", { name: "Redesenhar contorno do piso" })
    .click();
  await clickPoint(page, 1250, 1250);
  await page.keyboard.press("Escape");
  expect((await current(page)).model.floorFinishes![0].contour).toEqual(
    first.contour,
  );
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: /T-052 Pisos/ })
    .first()
    .click();
  await expect(page.getByTestId("drawing")).toBeVisible();
  await selectElement(page, first.id);
  await expect(page.getByLabel("Padrão do piso", { exact: true })).toHaveValue(
    "finish-16",
  );
  await expect(
    page.getByLabel("Deslocamento de nível", { exact: true }),
  ).toHaveValue("-5");
});

test("T-052 múltiplos pisos, sobreposição e limites da laje @fluxo", async ({
  page,
}) => {
  await load(page);
  await draw(page);
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("60");
  await page.getByLabel("Largura da peça", { exact: true }).fill("60");
  await apply(page);
  await draw(page, [
    [18750, 0],
    [40000, 0],
    [40000, 30000],
    [18750, 30000],
  ]);
  await expect(page.getByRole("alert")).toContainText("sobrepor");
  expect((await current(page)).model.floorFinishes).toHaveLength(1);
  await page
    .getByRole("button", { name: "Cancelar edição", exact: true })
    .click();
  await draw(page, [
    [20000, 0],
    [41250, 0],
    [41250, 30000],
    [20000, 30000],
  ]);
  await expect(page.getByRole("alert")).toContainText("dentro da área da laje");
  expect((await current(page)).model.floorFinishes).toHaveLength(1);
  await page
    .getByRole("button", { name: "Cancelar edição", exact: true })
    .click();
  await draw(page, [
    [20000, 0],
    [40000, 0],
    [40000, 30000],
    [20000, 30000],
  ]);
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("30");
  await page.getByLabel("Largura da peça", { exact: true }).fill("30");
  await page
    .getByLabel("Padrão do piso", { exact: true })
    .selectOption("finish-26");
  await apply(page);
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(2);
  const second = (await current(page)).model.floorFinishes![1];
  await selectElement(page, second.id);
  await page.getByRole("button", { name: "Excluir piso", exact: true }).click();
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(1);
});

test("T-052 assistência visual e criação ao fechar, com padrões 40x40 e Aplicar para alterações @interface", async ({
  page,
}) => {
  await load(page);
  await page.getByRole("button", { name: "Piso", exact: true }).click();
  await expect(
    page.getByLabel("Comprimento da peça", { exact: true }),
  ).toHaveValue("40");
  await expect(page.getByLabel("Largura da peça", { exact: true })).toHaveValue(
    "40",
  );
  await expect(
    page.getByRole("button", { name: "Aplicar piso", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("50");
  await page.getByLabel("Largura da peça", { exact: true }).fill("25");
  for (const [x, y] of [
    [0, 0],
    [20000, 0],
    [20000, 30000],
  ])
    await clickPoint(page, x, y);
  await movePoint(page, 37, 30080);
  const preview = async () =>
    JSON.parse(
      (await page
        .getByTestId("drawing")
        .getAttribute("data-floor-finish-preview"))!,
    );
  await expect
    .poll(async () => (await preview()).measurement)
    .toBe("200 cm · 180°");
  expect((await preview()).fillable).toBe(true);
  expect((await preview()).points).toEqual([
    { x: 0, y: 0 },
    { x: 20000, y: 0 },
    { x: 20000, y: 30000 },
    { x: 0, y: 30000 },
  ]);
  expect((await current(page)).model.floorFinishes).toHaveLength(0);
  await page.screenshot({ path: ".tools/t052-desenho-assistido.png" });
  await clickPoint(page, 37, 30080);
  await movePoint(page, 80, 80);
  await expect.poll(async () => (await preview()).closing).toBe(true);
  expect((await preview()).measurement).toBe("300 cm · 270°");
  await page.screenshot({ path: ".tools/t052-fechamento-assistido.png" });
  await clickPoint(page, 80, 80);
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(1);
  const finish = (await current(page)).model.floorFinishes![0];
  expect(finish.pieceLength).toBe(5000);
  expect(finish.pieceWidth).toBe(2500);
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(0);
  await page.getByRole("button", { name: "Refazer", exact: true }).click();
  await selectElement(page, finish.id);
  await page
    .getByLabel("Padrão do piso", { exact: true })
    .selectOption("finish-30");
  expect((await current(page)).model.floorFinishes![0].patternId).toBe(
    "finish-01",
  );
  await apply(page);
  expect((await current(page)).model.floorFinishes![0].patternId).toBe(
    "finish-30",
  );
});

test("T-052 trinta prévias locais, padrão detalhado na Planta e camadas 3D @interface", async ({
  page,
}) => {
  await load(page);
  await draw(page);
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("60");
  await page.getByLabel("Largura da peça", { exact: true }).fill("30");
  const select = page.getByLabel("Padrão do piso", { exact: true });
  await expect(select.locator("option")).toHaveCount(30);
  for (const id of [
    "finish-01",
    "finish-06",
    "finish-11",
    "finish-16",
    "finish-21",
    "finish-26",
  ]) {
    await select.selectOption(id);
    await expect(
      page.getByRole("img", { name: /^Prévia do piso:/ }),
    ).toBeVisible();
  }
  const gallery = await page.evaluate(async () => {
    const path = "/src/domain/floor-finish-catalog.ts",
      texturePath = "/src/editor/floor-finish-textures.ts";
    const { FLOOR_FINISH_PATTERNS } = await import(path),
      { floorFinishTexture } = await import(texturePath);
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 6 * 180;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fffefb";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const unique = new Set();
    FLOOR_FINISH_PATTERNS.forEach(
      (p: { id: string; name: string }, i: number) => {
        const texture = floorFinishTexture(p.id);
        unique.add(texture.toDataURL());
        const x = (i % 5) * 200,
          y = Math.floor(i / 5) * 180;
        ctx.drawImage(texture, x + 8, y + 8, 184, 140);
        ctx.fillStyle = "#234b40";
        ctx.font = "12px sans-serif";
        ctx.fillText(p.name, x + 8, y + 166);
      },
    );
    return { image: canvas.toDataURL(), unique: unique.size };
  });
  expect(gallery.unique).toBe(30);
  await writeFile(
    ".tools/t052-catalogo.png",
    Buffer.from(gallery.image.split(",")[1], "base64"),
  );
  await apply(page);
  await page.screenshot({ path: ".tools/t052-planta.png" });
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await expect(page.getByTestId("scene3d").locator("canvas")).toHaveAttribute(
    "data-camera",
    /.+/,
  );
  await page.screenshot({ path: ".tools/t052-3d.png" });
});

test("T-052 mover, ajustar aresta e somente leitura @fluxo", async ({
  page,
}) => {
  await load(page);
  await draw(page);
  await page.getByLabel("Comprimento da peça", { exact: true }).fill("60");
  await page.getByLabel("Largura da peça", { exact: true }).fill("60");
  await apply(page);
  const finish = (await current(page)).model.floorFinishes![0];
  const drag = async (from: number[], to: number[]) => {
    const drawing = page.getByTestId("drawing"),
      box = (await drawing.boundingBox())!,
      c = JSON.parse((await drawing.getAttribute("data-camera"))!);
    await page.mouse.move(
      box.x + c.x + from[0] * c.scale,
      box.y + c.y + from[1] * c.scale,
    );
    await page.mouse.down();
    await page.mouse.move(
      box.x + c.x + to[0] * c.scale,
      box.y + c.y + to[1] * c.scale,
      { steps: 4 },
    );
    await page.mouse.up();
    await expect(
      page.getByRole("status").filter({ hasText: /^Salvo$/ }),
    ).toBeVisible();
  };
  await selectElement(page, finish.id);
  await drag([20000, 15000], [22500, 15000]);
  await expect
    .poll(async () =>
      Math.max(
        ...(await current(page)).model.floorFinishes![0].contour.map(
          (p) => p.x,
        ),
      ),
    )
    .toBe(22500);
  await drag([10000, 15000], [11250, 15000]);
  await expect
    .poll(async () =>
      Math.min(
        ...(await current(page)).model.floorFinishes![0].contour.map(
          (p) => p.x,
        ),
      ),
    )
    .toBe(1250);
  await page.evaluate(async () => {
    const path = "/src/state/store.ts";
    (await import(path)).useStore.setState({ readonly: true });
  });
  await expect(
    page.getByRole("button", { name: "Piso", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Aplicar piso", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByLabel("Padrão do piso", { exact: true }),
  ).toBeDisabled();
});

test("T-052 divisórias de todas as peças 40x40 legíveis a 104% @interface", async ({
  page,
}) => {
  await load(page);
  await draw(page, [
    [0, 0],
    [40000, 0],
    [40000, 30000],
    [0, 30000],
  ]);
  await page
    .getByLabel("Padrão do piso", { exact: true })
    .selectOption("finish-06");
  await apply(page);
  const original = await current(page);
  await page.getByRole("button", { name: "Projetos", exact: true }).click();
  await page.evaluate(
    (id) =>
      localStorage.setItem(
        `ecovit:project-view:v1:${id}`,
        JSON.stringify({ centerX: 20000, centerY: 15000, scale: 0.01248 }),
      ),
    original.project.id,
  );
  await page
    .getByRole("button", { name: /T-052 Pisos/ })
    .first()
    .click();
  const drawing = page.getByTestId("drawing");
  await expect(drawing).toBeVisible();
  await expect
    .poll(
      async () =>
        JSON.parse((await drawing.getAttribute("data-camera"))!).scale,
    )
    .toBeCloseTo(0.01248, 8);
  const contrasts = await drawing.evaluate((host) => {
    const camera = JSON.parse(host.getAttribute("data-camera")!);
    const canvas = document.createElement("canvas");
    canvas.width = host.clientWidth;
    canvas.height = host.clientHeight;
    const ctx = canvas.getContext("2d")!;
    host
      .querySelectorAll("canvas")
      .forEach((layer) =>
        ctx.drawImage(layer, 0, 0, canvas.width, canvas.height),
      );
    const brightness = (x: number, y: number) => {
      const p = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      return (p[0] + p[1] + p[2]) / 3;
    };
    const axis = (vertical: boolean, count: number, samples: number) =>
      Array.from({ length: count }, (_, i) => {
        const line =
          (i + 1) * 4000 * camera.scale + (vertical ? camera.x : camera.y);
        const diffs = Array.from({ length: samples }, (_, j) => {
          const along =
            (2000 + j * 4000) * camera.scale + (vertical ? camera.y : camera.x);
          const at = (delta: number) =>
            vertical
              ? brightness(line + delta, along)
              : brightness(along, line + delta);
          const center = Math.min(at(-1), at(0), at(1));
          return (at(-4) + at(4)) / 2 - center;
        });
        return diffs.reduce((a, b) => a + b, 0) / diffs.length;
      });
    return { vertical: axis(true, 9, 7), horizontal: axis(false, 7, 9) };
  });
  for (const value of [...contrasts.vertical, ...contrasts.horizontal])
    expect(value).toBeGreaterThan(8);
  await page.screenshot({ path: ".tools/t052-divisorias-104.png" });
  expect((await current(page)).model.floorFinishes).toEqual(
    original.model.floorFinishes,
  );
});

test("T-052 etiqueta do Ambiente tem prioridade sobre Piso, sem capturar o cômodo inteiro @interface", async ({
  page,
}) => {
  await load(page, true);
  await draw(page, [
    [0, 0],
    [40000, 0],
    [40000, 30000],
    [0, 30000],
  ]);
  await expect
    .poll(async () => (await current(page)).model.floorFinishes?.length)
    .toBe(1);
  const before = await current(page),
    halfLine = labelSpacing(18, 1) / 2;
  const room = page.getByRole("complementary", {
    name: "Propriedades do ambiente",
    exact: true,
  });
  const floor = page.getByRole("complementary", {
    name: "Propriedades do piso",
    exact: true,
  });
  await expect(floor).toBeVisible();
  await clickPoint(page, 20000, 15000 - halfLine);
  await expect(room).toBeVisible();
  await expect(
    page.getByLabel("Nome do ambiente", { exact: true }),
  ).toHaveValue("Ambiente 1");
  await clickPoint(page, 5000, 5000);
  await expect(floor).toBeVisible();
  await clickPoint(page, 20000, 15000 + halfLine);
  await expect(room).toBeVisible();
  await clickPoint(page, 20000, 20000);
  await expect(floor).toBeVisible();
  // Double click still opens the name editor through the same label geometry.
  const drawing = page.getByTestId("drawing"),
    box = (await drawing.boundingBox())!,
    camera = JSON.parse((await drawing.getAttribute("data-camera"))!);
  await page.mouse.dblclick(
    box.x + camera.x + 20000 * camera.scale,
    box.y + camera.y + (15000 - halfLine) * camera.scale,
  );
  await expect(
    page.getByLabel("Nome do ambiente", { exact: true }),
  ).toBeFocused();
  await page.getByLabel("Nome do ambiente", { exact: true }).press("Tab");
  await page.evaluate(async () => {
    const path = "/src/state/store.ts";
    (await import(path)).useStore.setState({ readonly: true });
  });
  await clickPoint(page, 5000, 5000);
  await expect(floor).toBeVisible();
  await clickPoint(page, 20000, 15000 + halfLine);
  await expect(room).toBeVisible();
  await expect(
    page.getByLabel("Nome do ambiente", { exact: true }),
  ).toBeDisabled();
  expect((await current(page)).model).toEqual(before.model);
  await page.screenshot({ path: ".tools/t052-prioridade-ambiente.png" });
});
