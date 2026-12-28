export type Position = {
  x: number;
  y: number;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

// Repositions the given rectangle so that it stays within the viewport.
// The top-left corner of the viewport is assumed to be the origin.
export function reposition(
  x: number,
  y: number,
  width: number,
  height: number,
  offsetX: number = 10,
  offsetY: number = 10,
  horizontalMargin: number = 20,
  verticalMargin: number = 20
): Position {
  const pageWidth =
    window.innerWidth ||
    document.documentElement.clientWidth ||
    document.body.clientWidth;

  const pageHeight =
    window.innerHeight ||
    document.documentElement.clientHeight ||
    document.body.clientHeight;

  return {
    x: clamp(x + offsetX, horizontalMargin, pageWidth - horizontalMargin - width),
    y: clamp(y + offsetY, verticalMargin, pageHeight - verticalMargin - height),
  };
}
