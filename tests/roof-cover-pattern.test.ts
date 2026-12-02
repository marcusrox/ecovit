import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { roofFaces, type Roof } from "../src/domain/roofs";
import { RoofCoverPattern } from "../src/editor/RoofCoverPattern";

const roof: Roof = {
  id: "roof",
  floorId: "floor",
  name: "Telhado",
  x: 1000,
  y: 2000,
  width: 80000,
  depth: 60000,
  kind: "hip",
  orientation: "auto",
  height: 28000,
  pitch: 2000,
  eaves: { left: 0, right: 0, top: 0, bottom: 0 },
};
function draw(
  type: NonNullable<Roof["covering"]>["type"],
  scale: number,
  side = "top",
) {
  const r = { ...roof, covering: { type, description: "colonial" } };
  return renderToStaticMarkup(
    createElement(RoofCoverPattern, {
      roof: r,
      face: roofFaces(r).find((f) => f.side === side)!,
      scale,
    }),
  );
}

it("mantém cobertura sem tipo e outra uniformes, sem inferir acabamento da descrição", () => {
  expect(draw(undefined, 0.012)).toBe("");
  expect(draw("other", 0.012)).toBe("");
  expect(draw("sandwich", 0.012)).not.toBe(draw("ceramic", 0.012));
});

it.each(["ceramic", "sandwich", "fiber-cement", "metal"] as const)(
  "%s reduz detalhes e oculta marcas quando o espaçamento fica pequeno na tela",
  (type) => {
    const spacing = type === "sandwich" ? 6000 : 3000;
    expect(draw(type, 5.9 / spacing)).toBe("");
    const simple = draw(type, 6 / spacing);
    const detailed = draw(type, 12 / spacing);
    expect(simple).toContain('data-roof-cover-pattern="' + type + '"');
    expect(detailed.length).toBeGreaterThan(simple.length);
  },
);

it("recorta as marcas à face, mantém fundo transparente e não intercepta eventos", () => {
  const html = draw("ceramic", 0.012);
  const face = roofFaces(roof).find((f) => f.side === "top")!;
  expect(html).toContain(
    `points="${face.points.map((p) => `${p.x},${p.y}`).join(" ")}"`,
  );
  expect(html).toContain('pointer-events="none"');
  expect(html).toContain('fill="none"');
  expect(html).not.toContain("<rect");
  expect(html).toContain('patternUnits="userSpaceOnUse"');
  expect(html).toContain("translate(1000 2000) rotate(0)");
  expect(draw("ceramic", 0.012, "left")).toContain(
    "translate(1000 2000) rotate(90)",
  );
});
