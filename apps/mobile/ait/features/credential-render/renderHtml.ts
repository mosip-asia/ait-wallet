/**
 * Renders a VC with its issuer's HTML template (W3C VC render method).
 * Fetches the template linked in `renderMethod` and the schema linked in
 * `credentialSchema`, then fills {{path}} with VC values and
 * {{labels.path}} with the schema's field titles.
 */
type Json = Record<string, unknown>;

const LABEL = Symbol('label');
const FETCH_TIMEOUT_MS = 10_000;

export const SANDBOX_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'";

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const list = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value ? [value] : [];

function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function findTemplateUrl(vc: unknown): string | undefined {
  if (!isRecord(vc)) return undefined;
  for (const method of list(vc.renderMethod)) {
    if (!isRecord(method) || !isRecord(method.template)) continue;
    const {mediaType, id} = method.template;
    if (
      typeof mediaType === 'string' &&
      mediaType.split(';')[0].trim().toLowerCase() === 'text/html'
    ) {
      const url = httpsUrl(id);
      if (url) return url;
    }
  }
  return undefined;
}

function findSchemaUrl(vc: Json): string | undefined {
  const schemas = list(vc.credentialSchema).filter(isRecord);
  const preferred =
    schemas.find(s => typeof s.type === 'string' && /JsonSchema/i.test(s.type)) ??
    schemas[0];
  return httpsUrl(preferred?.id);
}

function labelsFrom(schema: unknown): Record<string | symbol, unknown> {
  if (!isRecord(schema) || !isRecord(schema.properties)) return {};
  const result: Record<string | symbol, unknown> = {};
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (isRecord(prop) && isRecord(prop.properties)) {
      const nested = labelsFrom(prop);
      if (typeof prop.title === 'string') {
        nested[LABEL] = prop.title;
      }
      result[key] = nested;
    } else {
      result[key] =
        isRecord(prop) && typeof prop.title === 'string' ? prop.title : key;
    }
  }
  return result;
}

const toText = (value: unknown): string => {
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(toText).filter(Boolean).join(', ');
  }
  if (isRecord(value)) {
    const record = value as Record<string | symbol, unknown>;
    if (typeof record[LABEL] === 'string') {
      return record[LABEL] as string;
    }
    if (typeof record.name === 'string' || typeof record.name === 'number') {
      return String(record.name);
    }
  }
  return '';
};

function resolvePath(root: Json, path: string): unknown {
  let node: unknown = root;
  for (const key of path.split('.')) {
    if (!isRecord(node) || !Object.prototype.hasOwnProperty.call(node, key)) {
      return undefined;
    }
    node = node[key];
  }
  return node;
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, c => HTML_ESCAPES[c] ?? c);

function applySandboxCsp(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;
  return /<head\b[^>]*>/i.test(html)
    ? html.replace(/<head\b[^>]*>/i, match => `${match}${meta}`)
    : `${meta}${html}`;
}

async function get(url: string, externalSignal?: AbortSignal): Promise<string> {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const onAbort = () => controller?.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller?.abort();
    } else {
      externalSignal.addEventListener('abort', onAbort, {once: true});
    }
  }
  const timer = controller
    ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    : undefined;
  try {
    const response = await fetch(
      url,
      controller ? {signal: controller.signal} : undefined,
    );
    if (!response.ok) throw new Error(`Could not fetch ${url}`);
    return await response.text();
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

/** The filled HTML, or null if the VC has no HTML template. */
export async function renderHtml(
  vc: unknown,
  signal?: AbortSignal,
): Promise<string | null> {
  if (!isRecord(vc)) return null;
  const templateUrl = findTemplateUrl(vc);
  if (!templateUrl) return null;
  const schemaUrl = findSchemaUrl(vc);
  const [template, schema] = await Promise.all([
    get(templateUrl, signal),
    schemaUrl
      ? get(schemaUrl, signal)
          .then(JSON.parse)
          .catch(() => undefined)
      : Promise.resolve(undefined),
  ]);
  const view: Json = {...vc, labels: labelsFrom(schema)};
  const filled = template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) =>
    escapeHtml(toText(resolvePath(view, path))),
  );
  return applySandboxCsp(filled);
}
