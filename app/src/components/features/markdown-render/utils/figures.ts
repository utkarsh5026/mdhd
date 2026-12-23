import type { Element, Root, RootContent } from 'hast';

const isBlank = (node: RootContent) => node.type === 'text' && !node.value.trim();

/** The image, when it's the only thing in this paragraph. */
function onlyImage(node: RootContent): Element | null {
  if (node.type !== 'element' || node.tagName !== 'p') return null;
  const rest = node.children.filter((child) => !isBlank(child));
  const [image] = rest;
  return rest.length === 1 && image.type === 'element' && image.tagName === 'img' ? image : null;
}

function liftImages(parent: Root | Element): void {
  parent.children = parent.children.map((child) => {
    const image = onlyImage(child as RootContent);
    if (image) return { ...image, properties: { ...image.properties, dataFigure: 'true' } };
    if (child.type === 'element') liftImages(child);
    return child;
  }) as typeof parent.children;
}

/**
 * Rehype plugin that turns an image in a paragraph of its own into a figure.
 *
 * Markdown wraps every image in a paragraph, which can't hold a caption or a
 * viewer. An image that shares its line with something, such as a row of
 * badges, stays in the text and isn't marked.
 */
export function rehypeFigures() {
  return liftImages;
}
