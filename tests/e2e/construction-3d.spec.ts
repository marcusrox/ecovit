import { test, expect, type Page } from "./auth";
import { createProject, makeWall } from "../../src/domain/project";
import { viewPoint } from "../../src/domain/construction-view";
import sharp from "sharp";
import { createHash } from "node:crypto";

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    return {
      doc: s.doc,
      history: s.history,
      active: s.activeFloorId,
      mode: s.mode,
    };
  });
}
async function open(
  page: Page,
  largeTerrain = false,
  terrainOnly = false,
  asymmetric = false,
) {
  const doc = createProject("Construção 3D", {
      length: 2500,
      width: 1250,
      height: 700,
    }),
    floor = doc.model.floors[0];
  const corners = [
    { x: 0, y: 0 },
    { x: 60000, y: 0 },
    { x: 60000, y: asymmetric ? 20000 : 40000 },
    ...(asymmetric
      ? [
          { x: 25000, y: 20000 },
          { x: 25000, y: 50000 },
        ]
      : []),
    { x: 0, y: asymmetric ? 50000 : 40000 },
  ];
  doc.model.walls = corners.map((p, i) =>
    makeWall(p, corners[(i + 1) % corners.length], 1250, floor.id, 28000, 1)!,
  );
  doc.model.openings = [
    {
      id: crypto.randomUUID(),
      wallId: doc.model.walls[0].id,
      kind: "door",
      offset: 10000,
      width: 10000,
      base: 0,
      height: 21000,
      appearance: { type: "swing", orientation: 0 },
    },
    {
      id: crypto.randomUUID(),
      wallId: doc.model.walls[0].id,
      kind: "window",
      offset: 35000,
      width: 15000,
      base: 10000,
      height: 14000,
      appearance: { type: "sliding", orientation: 0 },
    },
  ];
  doc.model.slabs = [
    {
      id: crypto.randomUUID(),
      floorId: floor.id,
      thickness: 1200,
      contour: corners,
      openings: asymmetric
        ? [
            {
              id: crypto.randomUUID(),
              contour: [
                { x: 5000, y: 30000 },
                { x: 15000, y: 30000 },
                { x: 15000, y: 40000 },
                { x: 5000, y: 40000 },
              ],
            },
          ]
        : [],
    },
  ];
  doc.model.roofs = [
    {
      id: crypto.randomUUID(),
      floorId: floor.id,
      name: "Cobertura",
      x: 0,
      y: 0,
      width: 60000,
      depth: 40000,
      kind: "hip",
      orientation: "auto",
      height: 28000,
      pitch: 2000,
      eaves: { left: 2500, right: 2500, top: 2500, bottom: 2500 },
      covering: { type: "ceramic" },
    },
  ];
  doc.model.terrain = {
    id: crypto.randomUUID(),
    material: "grass",
    revision: 1,
    textureOrigin: { x: 0, y: 0 },
    contour: [
      { x: -10000, y: -10000 },
      { x: 80000, y: -10000 },
      { x: 80000, y: 60000 },
      { x: -10000, y: 60000 },
    ],
  };
  if (terrainOnly) {
    // Camera/layout coverage needs a visible surface, without unrelated brick composition.
    doc.model.walls = [];
    doc.model.openings = [];
    doc.model.slabs = [];
    doc.model.roofs = [];
  }
  await page.goto("/");
  if (largeTerrain)
    doc.model.terrain!.contour = [
      { x: -49000000, y: -49000000 },
      { x: 49060000, y: -49000000 },
      { x: 49060000, y: 49040000 },
      { x: -49000000, y: 49040000 },
    ];
  await page.getByTestId("import-file").setInputFiles({
    name: "3d.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  return { doc, floor };
}
async function enter(page: Page) {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  const canvas = page.getByTestId("scene3d").locator("canvas");
  await expect(canvas).toHaveAttribute("data-camera", /.+/);
  return canvas;
}

test("3D desloca com meio e Espaço sem alterar giro ou zoom @fluxo", async ({
  page,
}) => {
  await open(page, false, true);
  const before = await snapshot(page);
  const canvas = await enter(page);
  const pose = async () =>
    JSON.parse((await canvas.getAttribute("data-camera"))!);
  const offset = (p: { position: number[]; target: number[] }) =>
    p.position.map((v, i) => v - p.target[i]);
  const drag = async (button: "left" | "middle" | "right") => {
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down({ button });
    await page.mouse.move(
      box.x + box.width / 2 + 60,
      box.y + box.height / 2 + 30,
      { steps: 5 },
    );
    await page.mouse.up({ button });
  };
  // Remove focus from the mode button, preserving its native Space activation.
  await canvas.click();
  for (const gesture of ["middle", "right", "space"] as const) {
    const initial = await pose();
    if (gesture === "space") await page.keyboard.down("Space");
    await drag(gesture === "space" ? "left" : gesture);
    if (gesture === "space") await page.keyboard.up("Space");
    const moved = await pose();
    expect(moved.target).not.toEqual(initial.target);
    offset(moved).forEach((v, i) =>
      expect(v).toBeCloseTo(offset(initial)[i], 8),
    );
    expect(moved.zoomReference).toBe(initial.zoomReference);
  }
  const initial = await pose();
  await drag("left");
  const rotated = await pose();
  expect(rotated.target).toEqual(initial.target);
  expect(offset(rotated)).not.toEqual(offset(initial));
  await page.keyboard.down("Space");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.keyboard.up("Space");
  const blurred = await pose();
  await drag("left");
  expect((await pose()).target).toEqual(blurred.target);
  expect(offset(await pose())).not.toEqual(offset(blurred));
  expect(await snapshot(page)).toEqual({ ...before, mode: "3d" });
});

test("T-050 planta assimétrica conserva orientação entre 2D e 3D @fluxo", async ({
  page,
}) => {
  await open(page, false, false, true);
  const before = await snapshot(page);
  await page.screenshot({ path: ".tools/orientation-asymmetric-2d.png" });
  const canvas = await enter(page);
  await page.screenshot({ path: ".tools/orientation-asymmetric-3d.png" });
  await page.getByRole("checkbox", { name: "Telhados", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Terreno", exact: true }).uncheck();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  for (let i = 0; i < 3; i++)
    await page
      .getByRole("button", { name: "Girar à esquerda", exact: true })
      .click();
  for (let i = 0; i < 4; i++)
    await page
      .getByRole("button", { name: "Inclinar para cima", exact: true })
      .click();
  const pose = JSON.parse((await canvas.getAttribute("data-camera"))!);
  expect(pose.position[0]).toBeCloseTo(pose.target[0], 6);
  expect(pose.position[1]).toBeGreaterThan(pose.target[1]);
  expect(pose.position[2]).toBeGreaterThan(pose.target[2]);
  await page.screenshot({ path: ".tools/orientation-asymmetric-top.png" });
  const after = await snapshot(page);
  expect(after.doc).toEqual(before.doc);
  expect(after.history).toEqual(before.history);
  const saved = await canvas.getAttribute("data-camera");
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await expect(await enter(page)).toHaveAttribute("data-camera", saved!);
});

test("T-050 navegação, visibilidade e retorno preservam documento e câmera @fluxo", async ({
  page,
}) => {
  const errors: string[] = [];
  const modules: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/three/ConstructionScene")) modules.push(r.url());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const { floor } = await open(page),
    before = await snapshot(page);
  expect(modules).toEqual([]);
  const started = Date.now();
  const canvas = await enter(page),
    initial = await canvas.getAttribute("data-camera");
  expect(modules.length).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: "Recolher controles 3D", exact: true })
    .click();
  await expect(
    page.getByRole("complementary", { name: "Controles da visualização 3D" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Mostrar controles 3D", exact: true })
    .click();
  await test.info().attach("3d-opening", {
    body: JSON.stringify({ milliseconds: Date.now() - started }),
    contentType: "application/json",
  });
  await page
    .getByRole("button", { name: "Girar à direita", exact: true })
    .click();
  await expect(canvas).not.toHaveAttribute("data-camera", initial!);
  await page.getByRole("button", { name: "Ampliar zoom", exact: true }).click();
  await page
    .getByRole("button", { name: "Deslocar para cima", exact: true })
    .click();
  const memory = await canvas.getAttribute("data-camera");
  await page.getByRole("checkbox", { name: "Telhados", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Terreno", exact: true }).uncheck();
  await page.screenshot({ path: ".tools/t050-interior.png" });
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await expect(page.getByTestId("view3d")).toHaveCount(0);
  const after = await snapshot(page);
  expect(after.doc).toEqual(before.doc);
  expect(after.history).toEqual(before.history);
  expect(after.active).toBe(floor.id);
  expect(after.mode).toBe("plan");
  const reopened = await enter(page);
  await expect(reopened).toHaveAttribute("data-camera", memory!);
  await expect(
    page.getByRole("checkbox", { name: "Telhados", exact: true }),
  ).not.toBeChecked();
  await page.getByRole("checkbox", { name: "Telhados", exact: true }).check();
  await page.getByRole("checkbox", { name: "Terreno", exact: true }).check();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  await page.screenshot({ path: ".tools/t050-exterior.png" });
  // Browser frames continue, but the idle 3D renderer must stop drawing.
  const frames = await reopened.evaluate(async (node) => {
    const wait = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    await wait();
    await wait();
    const before = (node as HTMLElement).dataset.frames;
    await wait();
    await wait();
    return [before, (node as HTMLElement).dataset.frames];
  });
  expect(frames[1]).toBe(frames[0]);
  await page.getByRole("checkbox", { name: floor.name, exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Terreno", exact: true }).uncheck();
  await expect(page.getByTestId("scene3d")).toHaveAttribute("data-parts", "0");
  await expect(
    page.getByText("Todos os elementos estão ocultos.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: floor.name, exact: true }).check();
  const withRoof = Number(
    await page.getByTestId("scene3d").getAttribute("data-parts"),
  );
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    await s.commit({ ...s.doc, model: { ...s.doc.model, roofs: [] } }, "roof");
  });
  await enter(page);
  const withoutRoof = Number(
    await page.getByTestId("scene3d").getAttribute("data-parts"),
  );
  expect(withoutRoof).toBeLessThan(withRoof);
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await page.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: /^Salvo$/ }),
  ).toBeVisible();
  await enter(page);
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-parts",
    String(withRoof),
  );
  expect(errors).toEqual([]);
});

test("T-050 guarda de telhado, somente leitura e perda do contexto @fluxo", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Telhado", exact: true }).click();
  const roof = (await snapshot(page)).doc.model.roofs[0];
  await page
    .getByLabel("Telhado selecionado", { exact: true })
    .selectOption(roof.id);
  await page.getByLabel("Nome do telhado", { exact: true }).fill("Rascunho");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  const guard = page
    .getByRole("dialog")
    .filter({ hasText: "Há parâmetros ainda não confirmados" });
  await expect(guard).toBeVisible();
  await guard
    .getByRole("button", { name: "Continuar editando", exact: true })
    .click();
  expect((await snapshot(page)).mode).toBe("roof");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await guard
    .getByRole("button", { name: "Descartar e continuar", exact: true })
    .click();
  await expect(page.getByTestId("scene3d")).toHaveAttribute(
    "data-ready",
    "true",
  );
  expect((await snapshot(page)).doc.model.roofs[0].name).toBe("Cobertura");
  await page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path);
    useStore.setState({ readonly: true });
  });
  await page
    .getByRole("button", { name: "Girar à esquerda", exact: true })
    .click();
  const before = await snapshot(page);
  await page
    .getByTestId("scene3d")
    .locator("canvas")
    .evaluate((canvas) => {
      const context = (canvas as HTMLCanvasElement).getContext("webgl2")!;
      const loss = context.getExtension("WEBGL_lose_context");
      if (!loss) throw Error("Extensão de perda de contexto indisponível");
      loss.loseContext();
    });
  await expect(
    page.getByRole("alert").filter({ hasText: "perdeu o contexto" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  const after = await snapshot(page);
  expect(after.mode).toBe("roof");
  expect(after.doc).toEqual(before.doc);
});

test("T-050 ausência de WebGL permite retornar sem alterar o projeto @fluxo", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: unknown[]
    ) {
      if (String(args[0]).includes("webgl")) return null;
      return Reflect.apply(original, this, args);
    } as typeof original;
  });
  await open(page);
  const before = await snapshot(page);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({
      hasText: /WebGL 2 indisponível|Não foi possível abrir a visualização 3D/,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  expect((await snapshot(page)).doc).toEqual(before.doc);
});

test("T-050 zoom próximo após terreno extenso conserva os planos de recorte @fluxo", async ({
  page,
}) => {
  await open(page, true);
  const canvas = await enter(page);
  for (let i = 0; i < 45; i++)
    await page
      .getByRole("button", { name: "Ampliar zoom", exact: true })
      .click();
  const camera = JSON.parse((await canvas.getAttribute("data-camera"))!),
    clipping = JSON.parse((await canvas.getAttribute("data-clipping"))!);
  const distance = Math.hypot(
    ...camera.position.map((p: number, i: number) => p - camera.target[i]),
  );
  expect(distance).toBeLessThan(3);
  expect(clipping.near).toBeLessThan(distance / 100);
  const corners: [number, number, number][] = [
    [-49000000, -49000000, 0],
    [49060000, -49000000, 0],
    [49060000, 49040000, 0],
    [-49000000, 49040000, 0],
  ];
  for (const corner of corners) {
    const point = viewPoint(corner, camera.origin);
    const distanceToCorner = Math.hypot(
      ...point.map((v, i) => v - camera.position[i]),
    );
    expect(clipping.far).toBeGreaterThan(distanceToCorner);
  }
  await page.getByRole("checkbox", { name: "Terreno", exact: true }).uncheck();
  await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  const reopened = await enter(page),
    restored = JSON.parse((await reopened.getAttribute("data-clipping"))!);
  expect(restored.near).toBeLessThan(0.05);
});

test("T-050 aviso parcial persiste com painel recolhido e diagnósticos abrem no 2D @fluxo", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    await s.commit({
      ...s.doc,
      model: {
        ...s.doc.model,
        walls: s.doc.model.walls.map((w: { height: number }, i: number) =>
          i ? w : { ...w, height: 700 },
        ),
      },
    });
  });
  const before = await snapshot(page);
  await enter(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "Consulta parcial" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Recolher controles 3D", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Consulta 3D parcial" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Diagnósticos \(/ }).click();
  await expect(
    page.getByRole("complementary", {
      name: "Diagnósticos do projeto",
      exact: true,
    }),
  ).toBeVisible();
  expect((await snapshot(page)).mode).toBe("plan");
  expect((await snapshot(page)).doc).toEqual(before.doc);
});

test("T-050 terreno acompanha os seis materiais e conserva o verde suave @fluxo", async ({
  page,
}) => {
  const { floor } = await open(page);
  const images: string[] = [];
  for (const label of [
    "Verde suave",
    "Grama",
    "Terra",
    "Areia",
    "Brita",
    "Piso intertravado",
  ]) {
    await page.getByRole("button", { name: "Terreno", exact: true }).click();
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: /^Salvo$/ }),
    ).toBeVisible();
    const materialIndex = images.length;
    await page.screenshot({
      path: `.tools/terrain-detail-2d-${materialIndex}.png`,
    });
    const before = await snapshot(page),
      canvas = await enter(page);
    await page
      .getByRole("checkbox", { name: floor.name, exact: true })
      .uncheck();
    await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
    const png = await canvas.screenshot();
    images.push(createHash("sha256").update(png).digest("hex"));
    if (label === "Verde suave") {
      const meta = await sharp(png).metadata();
      const pixel = await sharp(png)
        .extract({
          left: Math.floor(meta.width! / 2),
          top: Math.floor(meta.height! / 2),
          width: 1,
          height: 1,
        })
        .raw()
        .toBuffer();
      expect([...pixel.subarray(0, 3)]).toEqual([238, 243, 232]);
      await page.screenshot({ path: ".tools/terrain-soft-3d.png" });
    }
    const enlarge = page.getByRole("button", {
      name: "Ampliar zoom",
      exact: true,
    });
    await enlarge.click();
    await enlarge.click();
    await expect(page.getByTestId("3d-zoom-percentage")).toHaveText(
      /^156,[23]%$/,
    );
    await page.screenshot({
      path: `.tools/terrain-detail-3d-${materialIndex}-156.png`,
    });
    await enlarge.click();
    await expect(page.getByTestId("3d-zoom-percentage")).toHaveText("195,3%");
    await page.screenshot({
      path: `.tools/terrain-detail-3d-${materialIndex}-195.png`,
    });
    expect((await snapshot(page)).doc).toEqual(before.doc);
    await page
      .getByRole("button", { name: "Voltar ao 2D", exact: true })
      .click();
  }
  expect(new Set(images).size).toBe(6);
});

test("T-050 coberturas apresentam padrões distintos no 3D @fluxo", async ({
  page,
}) => {
  await open(page);
  const images: string[] = [];
  for (const type of ["sandwich", "fiber-cement", "metal", "ceramic"]) {
    await page.getByRole("button", { name: "Telhado", exact: true }).click();
    const roof = (await snapshot(page)).doc.model.roofs[0];
    await page
      .getByLabel("Telhado selecionado", { exact: true })
      .selectOption(roof.id);
    await page
      .getByLabel("Tipo de cobertura", { exact: true })
      .selectOption(type);
    await page
      .getByRole("button", { name: "Aplicar alterações", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: /^Salvo$/ }),
    ).toBeVisible();
    const before = await snapshot(page),
      canvas = await enter(page);
    await page
      .getByRole("checkbox", { name: "Terreno", exact: true })
      .uncheck();
    await page.getByRole("button", { name: "Enquadrar", exact: true }).click();
    const png = await canvas.screenshot();
    images.push(createHash("sha256").update(png).digest("hex"));
    await page.screenshot({ path: `.tools/roof-material-${type}.png` });
    const zoom = page.getByRole("group", { name: "Zoom da visualização 3D" });
    const enlarge = zoom.getByRole("button", {
      name: "Ampliar zoom",
      exact: true,
    });
    await enlarge.click();
    await enlarge.click();
    // 156.25% is a rounding boundary; camera arithmetic may land on either side.
    await expect(zoom.getByTestId("3d-zoom-percentage")).toHaveText(
      /^156,[23]%$/,
    );
    await page.screenshot({ path: `.tools/roof-details-${type}-156.png` });
    await enlarge.click();
    await expect(zoom.getByTestId("3d-zoom-percentage")).toHaveText("195,3%");
    await page.screenshot({ path: `.tools/roof-details-${type}-195.png` });
    if (type === "ceramic") {
      await page
        .getByRole("checkbox", { name: "Telhados", exact: true })
        .uncheck();
      await page.screenshot({ path: ".tools/brick-details-195.png" });
    }
    expect((await snapshot(page)).doc).toEqual(before.doc);
    await page
      .getByRole("button", { name: "Voltar ao 2D", exact: true })
      .click();
  }
  expect(new Set(images).size).toBe(4);
});

test("T-050 mensagem discreta e zoom no canto do canvas @interface", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 700 });
  await open(page, false, true);
  const canvas = await enter(page),
    scene = page.getByTestId("scene3d");
  const zoom = page.getByRole("group", {
    name: "Zoom da visualização 3D",
    exact: true,
  });
  const bounds = (await canvas.boundingBox())!,
    buttons = (await zoom.boundingBox())!,
    notice = (await scene.getByRole("status").boundingBox())!;
  expect(notice.width).toBeLessThan(bounds.width * 0.7);
  expect(notice.height).toBeLessThan(36);
  expect(buttons.x + buttons.width).toBeCloseTo(
    bounds.x + bounds.width - 12,
    0,
  );
  expect(buttons.y + buttons.height).toBeLessThanOrEqual(
    bounds.y + bounds.height,
  );
  expect(
    notice.x + notice.width <= buttons.x ||
      notice.y + notice.height <= buttons.y,
  ).toBe(true);
  const distance = async () => {
    const pose = JSON.parse((await canvas.getAttribute("data-camera"))!);
    return Math.hypot(
      ...pose.position.map((p: number, i: number) => p - pose.target[i]),
    );
  };
  const initial = await distance();
  const percentage = zoom.getByTestId("3d-zoom-percentage");
  await expect(percentage).toHaveText("100%");
  await zoom
    .getByRole("button", { name: "Ampliar zoom", exact: true })
    .press("Enter");
  expect(await distance()).toBeLessThan(initial);
  await expect(percentage).toHaveText("125%");
  await zoom
    .getByRole("button", { name: "Reduzir zoom", exact: true })
    .press("Enter");
  expect(await distance()).toBeCloseTo(initial, 6);
  await expect(percentage).toHaveText("100%");
  await canvas.hover();
  await page.mouse.wheel(0, -120);
  await expect(percentage).not.toHaveText("100%");
  await zoom
    .getByRole("button", { name: "Enquadrar", exact: true })
    .press("Enter");
  await expect(percentage).toHaveText("100%");
  await page.screenshot({ path: ".tools/3d-compact-controls.png" });
  await page
    .getByRole("button", { name: "Recolher controles 3D", exact: true })
    .click();
  await expect(zoom).toBeVisible();
  await zoom.getByRole("button", { name: "Ampliar zoom", exact: true }).click();
  expect(await distance()).toBeLessThan(initial);
  await expect(percentage).toHaveText("125%");
  await page.getByRole("button", { name: "Voltar ao 2D", exact: true }).click();
  await enter(page);
  await expect(page.getByTestId("3d-zoom-percentage")).toHaveText("125%");
});
