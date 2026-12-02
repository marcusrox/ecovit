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
        gradient.addColorStop(0, "#aa6744");
        gradient.addColorStop(0.35, "#cc8b62");
        gradient.addColorStop(0.85, "#bb7752");
        gradient.addColorStop(1, "#9c613f");
        ctx.fillStyle = gradient;
        ctx.fillRect(x, row * 256, 256, 256);
        ctx.strokeStyle = "#905737";
        ctx.lineWidth = 3;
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
      const shade = Math.round(178 + 12 * Math.cos((x / 256) * Math.PI * 2));
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade - 5})`;
      ctx.fillRect(x, 0, 1, 512);
    }
  } else if (material === "roof-metal") {
    for (const x of [64, 320]) {
      ctx.fillStyle = "#90a1aa";
      ctx.fillRect(x, 0, 11, 512);
      ctx.fillStyle = "#d4dce0";
      ctx.fillRect(x + 11, 0, 10, 512);
    }
  } else {
    ctx.fillStyle = "#94654d";
    ctx.fillRect(250, 0, 4, 512);
    ctx.fillStyle = "#d09d7e";
    ctx.fillRect(254, 0, 4, 512);
    ctx.strokeStyle = "#a27155";
    ctx.lineWidth = 2;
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
