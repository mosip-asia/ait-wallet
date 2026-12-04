/**
 * Renders a VC with its issuer's HTML template (W3C VC render method).
 * Fetches the template linked in `renderMethod` and the schema linked in
 * `credentialSchema`, then fills {{path}} with VC values and
 * {{labels.path}} with the schema's field titles.
 */
type Json = Record<string, any>;

const list = (value: unknown): any[] =>
  Array.isArray(value) ? value : value ? [value] : [];

export function findTemplateUrl(vc: unknown): string | undefined {
  return list((vc as Json)?.renderMethod).find(
    m => m?.template?.mediaType === 'text/html',
  )?.template?.id;
}

function labelsFrom(schema: Json | undefined): Json {
  return Object.fromEntries(
    Object.entries<any>(schema?.properties ?? {}).map(([key, prop]) => [
      key,
      prop?.properties ? labelsFrom(prop) : prop?.title ?? key,
    ]),
  );
}

const toText = (value: any): string =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : value?.name
    ? String(value.name)
    : '';

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    c =>
      ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[
        c
      ]!),
  );

async function get(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not fetch ${url}`);
  return response.text();
}

/** The filled HTML, or null if the VC has no HTML template. */
export async function renderHtml(vc: unknown): Promise<string | null> {
  const templateUrl = findTemplateUrl(vc);
  if (!templateUrl) return null;
  const schemaUrl = list((vc as Json).credentialSchema)[0]?.id;
  const [template, schema] = await Promise.all([
    get(templateUrl),
    schemaUrl ? get(schemaUrl).then(JSON.parse) : undefined,
  ]);
  const view: Json = {...(vc as Json), labels: labelsFrom(schema)};
  return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) =>
    escapeHtml(
      toText(path.split('.').reduce((node, key) => node?.[key], view)),
    ),
  );
}
