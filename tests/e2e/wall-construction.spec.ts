import { test, expect, type Page } from "./auth";
import {
  createProject,
  makeWall,
  defaultGroutSettings,
} from "../../src/domain/project";
import { defaultClampSettings } from "../../src/domain/clamps";

async function load(page: Page, context: boolean | "shared-left" = false) {
  const d = createProject("Vista construtiva T-045", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const floor = d.model.floors[0];
  d.project.channelLevels = [{ id: crypto.randomUUID(), top: 21000 }];
  d.project.groutSettings = {
    ...defaultGroutSettings(false),
    junctions: true,
    openings: true,
  };
  floor.groutMode = "reinforced";
  floor.clamps = {
    ...defaultClampSettings(1250),
    enabled: true,
    schedule: { mode: "list", courses: [5, 9, 13] },
  };
  floor.channelReinforcement = { enabled: true, count: 2, diameter: 100 };
  d.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 40000, y: 0 }, 1250, floor.id, 28000, 1)!,
    makeWall(
      { x: 10000, y: 1250 },
      { x: 10000, y: 17500 },
      1250,
      floor.id,
      21000,
      1,
    )!,
  ];
  d.model.openings = [
    {
      id: crypto.randomUUID(),
      wallId: d.model.walls[0].id,
      kind: "window",
      offset: 20000,
      width: 10000,
      base: 11200,
      height: 9800,
    },
  ];
  if (context) {
    d.model.walls = [
      makeWall({ x: 0, y: 0 }, { x: 10000, y: 0 }, 1250, floor.id, 21000, 1)!,
      makeWall(
        { x: 10000, y: 0 },
        { x: 10000, y: 20000 },
        1250,
        floor.id,
        28000,
        1,
      )!,
      makeWall({ x: -10000, y: 0 }, { x: 0, y: 0 }, 1250, floor.id, 14000, 1)!,
      makeWall(
        { x: 25000, y: 0 },
        { x: 30000, y: 0 },
        1250,
        floor.id,
        28000,
        1,
      )!,
    ];
    if (context === "shared-left") {
      d.model.walls = [
        makeWall(
          { x: 5000, y: 0 },
          { x: 15000, y: 0 },
          1250,
          floor.id,
          28000,
          1,
        )!,
        makeWall({ x: 0, y: 0 }, { x: 5000, y: 0 }, 1250, floor.id, 28000, 1)!,
        makeWall({ x: 0, y: 0 }, { x: 0, y: 20000 }, 1250, floor.id, 28000, 1)!,
      ];
      d.project.channelLevels = [{ id: crypto.randomUUID(), top: 22400 }];
    }
    d.model.openings = [
      {
        id: crypto.randomUUID(),
        wallId: d.model.walls[0].id,
        kind: "window",
        offset: 2500,
        width: 2500,
        base: 7000,
        height: 7000,
      },
    ];
  }
  await page.goto("/");
  await page.getByTestId("import-file").setInputFiles({
    name: "vista.ecovit",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
  await expect(page.getByRole("status")).toContainText("Salvo");
  await expect(
    page.getByRole("button", { name: "Ver vista construtiva" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Fiada", exact: true }).click();
  await page
    .getByLabel("Parede dos grautes", { exact: true })
    .selectOption({ label: "Parede 1" });
  return d;
}
async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const path = "/src/state/store.ts",
      { useStore } = await import(path),
      s = useStore.getState();
    return JSON.stringify({
      doc: s.doc,
      history: s.history,
      saved: s.saved,
      course: s.course,
    });
  });
}

test(
  "T-045 traço termina no ponto interno do perfil esquerdo",
  { tag: "@fluxo" },
  async ({ page }, info) => {
    await load(page, "shared-left");
    const before = await snapshot(page);
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    const view = page.getByRole("region", {
      name: "Vista construtiva",
      exact: true,
    });
    await view.getByLabel("Fiada consultada").selectOption("32");
    const drawing = page.getByTestId("wall-construction-drawing");
    const endpoints = () =>
      drawing.evaluate((svg) => {
        const point = svg.querySelector('circle[fill="#234a78"]')!;
        const cx = Number(point.getAttribute("cx")),
          cy = Number(point.getAttribute("cy"));
        const coordinates = Array.from(
          svg.querySelectorAll('line[stroke="#234a78"]'),
        )
          .filter((line) => Math.abs(Number(line.getAttribute("y1")) - cy) <= 4)
          .flatMap((line) => [
            Number(line.getAttribute("x1")),
            Number(line.getAttribute("x2")),
          ]);
        return {
          cx,
          min: Math.min(...coordinates),
          max: Math.max(...coordinates),
        };
      });
    await expect(drawing.locator('circle[fill="#234a78"]')).toHaveCount(1);
    const initial = await endpoints();
    expect(initial.min).toBeCloseTo(initial.cx, 5);
    await page.screenshot({
      path: info.outputPath("ponto-interno-esquerdo.png"),
      fullPage: true,
    });
    await view.getByRole("button", { name: "Inverter vista" }).click();
    const reversed = await endpoints();
    expect(reversed.max).toBeCloseTo(reversed.cx, 5);
    expect(await snapshot(page)).toBe(before);
  },
);

test(
  "T-045 contexto colinear e perpendicular conserva peças e alturas",
  { tag: "@fluxo" },
  async ({ page }, info) => {
    await load(page, true);
    const before = await snapshot(page);
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    const view = page.getByRole("region", {
      name: "Vista construtiva",
      exact: true,
    });
    const context = view.getByRole("region", { name: "Paredes na vista" });
    await expect(context).toContainText("Parede 1 · selecionada");
    await expect(context).toContainText("Parede 2 · perfil no encontro");
    await expect(context).toContainText("Parede 3 · continuidade colinear");
    await expect(context).not.toContainText("Parede 4");
    await expect(
      view.getByLabel("Fiada consultada").locator('option[value="40"]'),
    ).toHaveCount(1);
    await view.getByLabel("Fiada consultada").selectOption("35");
    await view.getByLabel("Elemento da fiada").selectOption({ index: 1 });
    await expect(
      view.getByRole("region", { name: "Informações do elemento" }),
    ).toContainText("Parede 2 · perfil no encontro");
    await page.screenshot({
      path: info.outputPath("contexto-paredes.png"),
      fullPage: true,
    });
    await view.getByRole("button", { name: "Inverter vista" }).click();
    await expect(context).toContainText("Parede 2 · perfil no encontro");
    expect(await snapshot(page)).toBe(before);
    await view.getByRole("button", { name: "Abrir na Fiada" }).click();
    await expect(page.getByLabel("Número da fiada")).toHaveValue("35");
  },
);

test(
  "T-045 acesso discreto pela Planta e retorno ao contexto de origem",
  { tag: "@fluxo" },
  async ({ page }, info) => {
    await load(page);
    await page.getByRole("button", { name: "Planta", exact: true }).click();
    const trigger = page.getByRole("button", {
      name: "Ver vista construtiva",
      exact: true,
    });
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute(
      "data-tooltip",
      "Ver vista construtiva",
    );
    expect((await trigger.textContent())?.trim()).toBe("");
    const before = await snapshot(page);
    const planCamera = await page
      .getByTestId("drawing")
      .getAttribute("data-camera");
    await trigger.focus();
    await page.screenshot({
      path: info.outputPath("acesso-planta.png"),
      fullPage: true,
    });
    await trigger.click();
    const view = page.getByRole("region", {
      name: "Vista construtiva",
      exact: true,
    });
    await expect(view).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Ferramentas do editor", exact: true }),
    ).not.toBeVisible();
    await expect(
      view.getByRole("button", { name: "Voltar à Planta" }),
    ).toBeVisible();
    await view.getByRole("button", { name: "Voltar à Planta" }).click();
    await expect(trigger).toBeFocused();
    expect(await snapshot(page)).toBe(before);
    expect(await page.getByTestId("drawing").getAttribute("data-camera")).toBe(
      planCamera,
    );
    await trigger.click();
    await view.getByLabel("Fiada consultada").selectOption("9");
    await view.getByRole("button", { name: "Abrir na Fiada" }).click();
    await expect(page.getByLabel("Número da fiada")).toHaveValue("9");
    await expect(trigger).toBeFocused();
    expect((await trigger.textContent())?.trim()).toBe("Ver vista construtiva");
    await trigger.click();
    await expect(
      view.getByRole("button", { name: "Voltar à Fiada" }),
    ).toBeVisible();
  },
);

test(
  "vista construtiva oferece zoom por botões, percentual e enquadramento",
  { tag: "@interface" },
  async ({ page }) => {
    await load(page);
    const before = await snapshot(page);
    const original = await page
      .getByTestId("drawing")
      .getAttribute("data-camera");
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    const drawing = page.getByTestId("wall-construction-drawing");
    const controls = page.getByRole("group", {
      name: "Zoom da vista construtiva",
    });
    const camera = async () =>
      JSON.parse((await drawing.getAttribute("data-camera"))!) as {
        x: number;
        y: number;
        scale: number;
      };
    const initial = await camera();
    const size = (await drawing.boundingBox())!;
    await controls
      .getByRole("button", { name: "Ampliar zoom", exact: true })
      .click();
    const enlarged = await camera();
    expect(enlarged.scale).toBeCloseTo(initial.scale * 1.2, 8);
    expect((size.width / 2 - enlarged.x) / enlarged.scale).toBeCloseTo(
      (size.width / 2 - initial.x) / initial.scale,
      5,
    );
    expect((size.height / 2 - enlarged.y) / enlarged.scale).toBeCloseTo(
      (size.height / 2 - initial.y) / initial.scale,
      5,
    );
    await expect(controls.getByLabel("Zoom atual")).toHaveText(
      `${Math.round((enlarged.scale / 0.012) * 100)}%`,
    );
    await controls
      .getByRole("button", { name: "Reduzir zoom", exact: true })
      .click();
    expect((await camera()).scale).toBeCloseTo(initial.scale, 8);
    await drawing.hover();
    await page.mouse.wheel(0, -120);
    await expect
      .poll(async () => (await camera()).scale)
      .toBeGreaterThan(initial.scale);
    const wheeled = await camera();
    await expect(controls.getByLabel("Zoom atual")).toHaveText(
      `${Math.round((wheeled.scale / 0.012) * 100)}%`,
    );
    await controls.getByRole("button", { name: "Enquadrar parede" }).focus();
    await page.keyboard.press("Enter");
    expect((await camera()).scale).toBeCloseTo(initial.scale, 8);
    await controls.screenshot({ path: ".tools/t047/zoom-controls.png" });
    await page.getByRole("button", { name: "Voltar à Fiada" }).click();
    await expect(page.getByTestId("drawing")).toHaveAttribute(
      "data-camera",
      original!,
    );
    expect(await snapshot(page)).toBe(before);
  },
);

test(
  "T-045 acesso contextual, retorno, câmera e consulta sem gravação",
  { tag: "@fluxo" },
  async ({ page }, info) => {
    await load(page);
    await page.getByLabel("Número da fiada").fill("5");
    const before = await snapshot(page);
    const planCamera = await page
      .getByTestId("drawing")
      .getAttribute("data-camera");
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    const view = page.getByRole("region", {
      name: "Vista construtiva",
      exact: true,
    });
    await expect(view).toBeVisible();
    await expect(page.getByTestId("drawing")).not.toBeVisible();
    await expect(view.getByLabel("Fiada consultada")).toHaveValue("5");
    await page.screenshot({
      path: info.outputPath("vista-cores.png"),
      fullPage: true,
    });
    await view.locator("summary").filter({ hasText: "Legenda" }).click();
    const legend = view.locator("details");
    await legend.scrollIntoViewIfNeeded();
    await legend.screenshot({ path: info.outputPath("legenda-cores.png") });
    await view.getByLabel("Fiada consultada").selectOption("16");
    const barOption = view
      .getByLabel("Elemento da fiada")
      .locator("option")
      .filter({ hasText: "Armadura horizontal" })
      .first();
    await view
      .getByLabel("Elemento da fiada")
      .selectOption((await barOption.getAttribute("value")) as string);
    await expect(
      view.getByRole("region", { name: "Informações do elemento" }),
    ).toContainText("2 barra(s) · Ø 10 mm");
    await view.getByLabel("Fiada consultada").selectOption("5");
    await expect(
      view.getByText("Modelo nominal com elementos internos revelados.", {
        exact: false,
      }),
    ).toBeVisible();
    await view.getByRole("button", { name: "Inverter vista" }).click();
    await view.getByLabel("Identificações", { exact: true }).uncheck();
    await view.getByLabel("Fiada consultada").selectOption("9");
    const drawing = page.getByTestId("wall-construction-drawing"),
      box = (await drawing.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -100);
    const camera = await drawing.getAttribute("data-camera");
    await view.getByLabel("Elemento da fiada").selectOption({ index: 1 });
    await expect(
      view.getByRole("region", { name: "Informações do elemento" }),
    ).toBeVisible();
    expect(await snapshot(page)).toBe(before);
    await page.screenshot({
      path: info.outputPath("vista-construtiva.png"),
      fullPage: true,
    });
    await view.getByRole("button", { name: "Voltar à Fiada" }).click();
    await expect(page.getByLabel("Número da fiada")).toHaveValue("5");
    await expect(
      page.getByRole("button", { name: "Ver vista construtiva" }),
    ).toBeFocused();
    expect(await page.getByTestId("drawing").getAttribute("data-camera")).toBe(
      planCamera,
    );
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    await expect(view.getByLabel("Fiada consultada")).toHaveValue("5");
    expect(await drawing.getAttribute("data-camera")).toBe(camera);
    await expect(
      view.getByRole("button", { name: "Inverter vista" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      view.getByLabel("Identificações", { exact: true }),
    ).not.toBeChecked();
    await view.getByLabel("Fiada consultada").selectOption("9");
    await view.getByRole("button", { name: "Abrir na Fiada" }).click();
    await expect(page.getByLabel("Número da fiada")).toHaveValue("9");
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    await expect(view.getByLabel("Fiada consultada")).toHaveValue("9");
    await view.getByLabel("Parede consultada").selectOption({ index: 1 });
    await expect(
      view.getByRole("button", { name: "Inverter vista" }),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(
      view.getByLabel("Identificações", { exact: true }),
    ).not.toBeChecked();
  },
);

test(
  "T-045 pendências, somente leitura e resultado indisponível",
  { tag: "@fluxo" },
  async ({ page }) => {
    await load(page);
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    const view = page.getByRole("region", {
      name: "Vista construtiva",
      exact: true,
    });
    await page.evaluate(async () => {
      const path = "/src/state/store.ts",
        { useStore } = await import(path);
      const s = useStore.getState();
      useStore.setState({
        readonly: true,
        doc: {
          ...s.doc,
          generated: null,
          generationState: { status: "outdated", diagnostics: [] },
        },
      });
    });
    await expect(view.getByRole("status")).toContainText(
      "Resultado desatualizado",
    );
    await expect(
      view.getByRole("button", { name: "Abrir na Fiada" }),
    ).toBeDisabled();
    await expect(view.getByLabel("Elemento da fiada")).toBeDisabled();
    await expect(
      view.getByRole("button", { name: "Inverter vista" }),
    ).toBeEnabled();
    await view.getByRole("button", { name: "Voltar à Fiada" }).click();
    await expect(
      page.getByRole("button", { name: "Ver vista construtiva" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Ver vista construtiva" }).click();
    await expect(view).toBeVisible();
    await page.evaluate(async () => {
      const path = "/src/state/store.ts",
        { useStore } = await import(path),
        s = useStore.getState();
      useStore.setState({
        doc: { ...s.doc, model: { ...s.doc.model, walls: [] } },
      });
    });
    await expect(view).not.toBeVisible();
  },
);
