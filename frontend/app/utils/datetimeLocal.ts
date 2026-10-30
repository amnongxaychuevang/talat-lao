// <input type="datetime-local"> works in local time without a zone; the API takes ISO (UTC).

/** ISO from the API → "YYYY-MM-DDTHH:mm" in the browser's own clock ('' for none). */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

/** "YYYY-MM-DDTHH:mm" in the browser's clock → ISO for the API (null for empty). */
export function fromLocalInput(value: string) {
  return value ? new Date(value).toISOString() : null;
}
