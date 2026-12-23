/** The slice of SheetJS's CFB reader used here. It opens both OLE2 and zip archives. */
interface CfbModule {
  read: (data: Uint8Array, options: { type: 'array' }) => unknown;
  find: (container: unknown, path: string) => { content: ArrayLike<number> } | null;
}

/**
 * Opens an office document's container and returns a reader for its parts.
 *
 * Old `.doc` files are OLE2 and `.odt` files are zips. SheetJS — already in the
 * app for spreadsheet export — reads both, so neither needs a new dependency.
 *
 * @param buffer - The whole file.
 * @returns A lookup by part name, `null` for parts that aren't there.
 * @throws When the bytes are neither kind of container.
 */
export async function openContainer(
  buffer: ArrayBuffer
): Promise<(name: string) => Uint8Array | null> {
  const { CFB } = (await import('xlsx')) as unknown as { CFB: CfbModule };
  const container = CFB.read(new Uint8Array(buffer), { type: 'array' });

  return (name) => {
    const entry = CFB.find(container, name);
    return entry ? Uint8Array.from(entry.content) : null;
  };
}
