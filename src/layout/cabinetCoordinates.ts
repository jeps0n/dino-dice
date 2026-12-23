/** Read screen geometry in the cabinet's landscape coordinate system.
 * In portrait fallback the cabinet is rotated clockwise by CSS. */
export function unrotateCabinetBounds(
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, screenWidth: number,
) {
  return {
    x: rect.top,
    y: screenWidth - rect.left - rect.width,
    width: rect.height,
    height: rect.width,
  };
}

function rotatedCabinet(element: Element): boolean {
  return !!element.closest('.mobile-cabinet') && window.matchMedia('(orientation: portrait)').matches;
}

export function cabinetBounds(element: Element): DOMRect {
  const rect = element.getBoundingClientRect();
  if (!rotatedCabinet(element)) return rect;
  const { x, y, width, height } = unrotateCabinetBounds(rect, document.documentElement.clientWidth);
  return new DOMRect(x, y, width, height);
}

export function cabinetPointerX(element: Element, clientX: number, clientY: number): number {
  return rotatedCabinet(element) ? clientY : clientX;
}
