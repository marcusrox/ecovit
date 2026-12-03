import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Original schematic materials. A tile is 0.6 m wide, 1.2 m long for ceramic,
 * 0.6 m long for panels. Marks describe appearance, never roofing quantities. */
export function roofTexture(material: string) {
  if (
    ![
      "roof-ceramic",
      "roof-sandwich",
      "roof-fiber-cement",
      "roof-metal",
    ].includes(material)
  )
    return null;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 512;
  const ctx = tile.getContext("2d")!;
  const color =
    material === "roof-ceramic"
      ? "#bb7752"
      : material === "roof-sandwich"
        ? "#ba8264"
        : material === "roof-metal"
          ? "#b8c6ce"
          : "#b2b3ad";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 512);
  if (material === "roof-ceramic") {
    for (let row = 0; row < 2; row++) {
      const shift = row * 128;
      for (let col = -1; col < 3; col++) {
        const x = col * 256 + shift;
        const gradient = ctx.createLinearGradient(x, 0, x + 256, 0);
        gradient.addColorStop(0, "#955334");
        gradient.addColorStop(0.35, "#d7986b");
        gradient.addColorStop(0.85, "#bb7752");
        gradient.addColorStop(1, "#81482d");
        ctx.fillStyle = gradient;
        ctx.fillRect(x, row * 256, 256, 256);
        ctx.strokeStyle = "#784027";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x + 12, row * 256);
        ctx.lineTo(x, row * 256 + 246);
        ctx.quadraticCurveTo(
          x + 128,
          row * 256 + 266,
          x + 256,
          row * 256 + 246,
        );
        ctx.lineTo(x + 244, row * 256);
        ctx.stroke();
      }
    }
  } else if (material === "roof-fiber-cement") {
    for (let x = 0; x < 512; x++) {
      const shade = Math.round(178 + 26 * Math.cos((x / 256) * Math.PI * 2));
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade - 5})`;
      ctx.fillRect(x, 0, 1, 512);
    }
  } else if (material === "roof-metal") {
    for (const x of [64, 320]) {
      ctx.fillStyle = "#718691";
      ctx.fillRect(x - 4, 0, 18, 512);
      ctx.fillStyle = "#e3e9ed";
      ctx.fillRect(x + 14, 0, 14, 512);
    }
  } else {
    ctx.fillStyle = "#70462f";
    ctx.fillRect(246, 0, 10, 512);
    ctx.fillStyle = "#dfb18d";
    ctx.fillRect(256, 0, 8, 512);
    ctx.strokeStyle = "#805238";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(250, 256);
    ctx.lineTo(350, 256);
    ctx.stroke();
  }
  const texture = new CanvasTexture(tile);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
