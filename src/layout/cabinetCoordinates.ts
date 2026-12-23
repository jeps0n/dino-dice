/** Read geometry in the cabinet's landscape coordinate system. In mobile
 * play the origin is the visible surface, including any browser offset. */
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

function mobileSurface(element: Element) {
  return element.closest('.mobile-experience')?.getBoundingClientRect();
}

function rotatedCabinet(element: Element): boolean {
  return !!element.closest('.mobile-cabinet') && window.matchMedia('(orientation: portrait)').matches;
}

export function cabinetBounds(element: Element): DOMRect {
  const rect = element.getBoundingClientRect();
  const surface = mobileSurface(element);
  if (!surface) return rect;
  const local = new DOMRect(rect.left - surface.left, rect.top - surface.top, rect.width, rect.height);
  if (!rotatedCabinet(element)) return local;
  const { x, y, width, height } = unrotateCabinetBounds(local, surface.height);
  return new DOMRect(x, y, width, height);
}

export function cabinetPointerX(element: Element, clientX: number, clientY: number): number {
  const surface = mobileSurface(element);
  if (!surface) return clientX;
  return rotatedCabinet(element)
    ? surface.height - (clientY - surface.top)
    : clientX - surface.left;
}
