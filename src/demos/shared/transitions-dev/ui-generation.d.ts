export interface GenerationRun {
  finished: Promise<Element>;
  cancel: () => void;
  element: Element;
}

export function generate(
  element: Element,
  options?: Record<string, unknown>,
): GenerationRun;
