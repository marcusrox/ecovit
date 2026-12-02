import { useId } from "react";
import type { Roof, RoofFace } from "../domain/roofs";

/** Symbolic marks only: spacing does not describe actual roofing pieces. */
export function RoofCoverPattern({
  roof,
  face,
  scale,
}: {
  roof: Roof;
  face: RoofFace;
  scale: number;
}) {
  const id = `roof-cover-${useId().replace(/:/g, "")}`;
  const type = roof.covering?.type;
  const pixels = (type === "sandwich" ? 6000 : 3000) * scale;
  if (!type || type === "other" || pixels < 6) return null;
  const detailed = pixels >= 12;
  const horizontal = face.side === "left" || face.side === "right";
  let marks;
  switch (type) {
    case "ceramic":
      marks = (
        <>
          <path d="M0 0H6000 M0 6000H6000 M0 12000H6000 M0 0V6000 M3000 0V6000 M6000 0V6000 M1500 6000V12000 M4500 6000V12000" />
          {detailed && (
            <path d="M0 5500Q1500 6100 3000 5500T6000 5500 M-1500 11500Q0 12100 1500 11500T4500 11500T7500 11500" />
          )}
        </>
      );
      break;
    case "fiber-cement":
      marks = detailed ? (
        <path d="M1500 0Q2250 1500 1500 3000T1500 6000 M4500 0Q5250 1500 4500 3000T4500 6000" />
      ) : (
        <path d="M1500 0V6000 M4500 0V6000" />
      );
      break;
    case "metal":
      marks = (
        <>
          <path d="M1500 0V6000 M4500 0V6000" />
          {detailed && <path d="M2000 0V6000 M5000 0V6000" />}
        </>
      );
      break;
    case "sandwich":
      marks = (
        <>
          <path d="M3000 0V6000 M3000 3000H4200" />
          {detailed && <path d="M3500 0V6000 M1800 3000H3000" />}
        </>
      );
      break;
  }
  return (
    <g pointerEvents="none" aria-hidden="true" data-roof-cover-pattern={type}>
      <defs>
        <pattern
          id={id}
          width={6000}
          height={type === "ceramic" ? 12000 : 6000}
          patternUnits="userSpaceOnUse"
          patternTransform={`translate(${roof.x} ${roof.y}) rotate(${horizontal ? 90 : 0})`}
        >
          <g
            fill="none"
            stroke={
              type === "fiber-cement"
                ? "#757671"
                : type === "metal"
                  ? "#687c88"
                  : "#684d3c"
            }
            strokeOpacity={0.28}
            strokeWidth={0.7 / scale}
          >
            {marks}
          </g>
        </pattern>
      </defs>
      <polygon
        points={face.points.map((p) => `${p.x},${p.y}`).join(" ")}
        fill={`url(#${id})`}
      />
    </g>
  );
}
