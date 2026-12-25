/** Copies text that may still be loading. Rejects when the browser refuses. */
export async function copyText(text: string | Promise<string>) {
  // Safari drops the click's clipboard permission after an await, so the
  // pending text goes straight into the clipboard write.
  if (typeof ClipboardItem !== "undefined") {
    await navigator.clipboard.write([
      new ClipboardItem({
        "text/plain": Promise.resolve(text).then(
          (value) => new Blob([value], { type: "text/plain" }),
        ),
      }),
    ]);
  } else {
    await navigator.clipboard.writeText(await text);
  }
}

export async function fetchText(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}`);
  return response.text();
}
