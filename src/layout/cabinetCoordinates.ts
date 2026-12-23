/** Read screen geometry in the cabinet's landscape coordinate system.
 * In portrait fallback the cabinet is rotated counterclockwise by CSS. */
export function unrotateCabinetBounds(
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>, screenHeight: number,
) {
  return {
    x: screenHeight - rect.top - rect.height,
    y: rect.left,
    width: rect.height,
    height: rect.width,
  };
}

function rotatedCabinet(element: Element): boolean {
  return !!element.closest('.mobile-cabinet') && window.matchMedia('(orientation: portrait)').matches;
}

function screenHeight(element: Element): number {
  return element.closest('.mobile-experience')?.getBoundingClientRect().height
    ?? document.documentElement.clientHeight;
}

export function cabinetBounds(element: Element): DOMRect {
  const rect = element.getBoundingClientRect();
  if (!rotatedCabinet(element)) return rect;
  const { x, y, width, height } = unrotateCabinetBounds(rect, screenHeight(element));
  return new DOMRect(x, y, width, height);
}

export function cabinetPointerX(element: Element, clientX: number, clientY: number): number {
  return rotatedCabinet(element) ? screenHeight(element) - clientY : clientX;
}
