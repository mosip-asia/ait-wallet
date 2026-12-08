import {SANDBOX_CSP, findTemplateUrl, renderHtml} from './renderHtml';

const cspMeta = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;

const files: Record<string, string> = {
  'https://issuer.example/student-id.html':
    '<p>{{labels.credentialSubject.name}}: {{credentialSubject.name}}</p><p>{{labels.about}}: {{about}}</p>',
  'https://issuer.example/full-doc.html':
    '<!doctype html><html><head><title>ID</title></head><body>{{credentialSubject.name}}</body></html>',
  'https://issuer.example/student-id.json': JSON.stringify({
    properties: {
      credentialSubject: {properties: {name: {title: 'Name'}}},
      about: {title: 'Program', properties: {name: {title: 'Course Name'}}},
    },
  }),
  'https://issuer.example/bad-schema.json': '{not-json',
};

const globalScope = globalThis as unknown as {fetch?: unknown};

beforeEach(() => {
  globalScope.fetch = jest.fn(async (url: string) => ({
    ok: url in files,
    text: async () => files[url],
  }));
});
afterEach(() => {
  delete globalScope.fetch;
});

const vc = {
  credentialSubject: {
    name: 'Nisha <b>Gurung</b>',
    active: true,
    tags: ['M.Eng.', 'CS'],
  },
  about: {type: 'Course', name: 'Computer Science (M.Eng.)'},
  credentialSchema: {id: 'https://issuer.example/student-id.json'},
  renderMethod: {
    type: 'TemplateRenderMethod',
    template: {
      id: 'https://issuer.example/student-id.html',
      mediaType: 'text/html',
    },
  },
};

describe('findTemplateUrl', () => {
  it('accepts text/html with charset parameters over HTTPS', () => {
    expect(
      findTemplateUrl({
        renderMethod: {
          template: {
            id: 'https://issuer.example/card.html',
            mediaType: 'text/html; charset=utf-8',
          },
        },
      }),
    ).toBe('https://issuer.example/card.html');
  });

  it('rejects non-HTTPS template URLs', () => {
    expect(
      findTemplateUrl({
        renderMethod: [
          {template: {id: 'http://issuer.example/a.html', mediaType: 'text/html'}},
          {template: {id: 'file:///etc/passwd', mediaType: 'text/html'}},
        ],
      }),
    ).toBeUndefined();
  });
});

describe('renderHtml', () => {
  it('fills the template with VC values, nested schema labels, and CSP', async () => {
    expect(await renderHtml(vc)).toBe(
      `${cspMeta}<p>Name: Nisha &lt;b&gt;Gurung&lt;/b&gt;</p><p>Program: Computer Science (M.Eng.)</p>`,
    );
  });

  it('injects CSP inside <head> for full HTML documents', async () => {
    const docVc = {
      ...vc,
      renderMethod: {
        template: {
          id: 'https://issuer.example/full-doc.html',
          mediaType: 'text/html',
        },
      },
    };
    expect(await renderHtml(docVc)).toBe(
      `<!doctype html><html><head>${cspMeta}<title>ID</title></head><body>Nisha &lt;b&gt;Gurung&lt;/b&gt;</body></html>`,
    );
  });

  it('falls back gracefully when credentialSchema fails or is invalid JSON', async () => {
    const brokenSchema = {
      ...vc,
      credentialSchema: {id: 'https://issuer.example/bad-schema.json'},
    };
    expect(await renderHtml(brokenSchema)).toBe(
      `${cspMeta}<p>: Nisha &lt;b&gt;Gurung&lt;/b&gt;</p><p>: Computer Science (M.Eng.)</p>`,
    );
  });

  it('prefers JsonSchema entries when credentialSchema is an array', async () => {
    const multiSchema = {
      ...vc,
      credentialSchema: [
        {id: 'https://issuer.example/bad-schema.json', type: 'OtherSchema'},
        {id: 'https://issuer.example/student-id.json', type: 'JsonSchema'},
      ],
    };
    expect(await renderHtml(multiSchema)).toContain('<p>Name: Nisha');
  });

  it('blocks prototype traversal and formats booleans and arrays', async () => {
    files['https://issuer.example/edge.html'] =
      '<p>{{constructor.name}}|{{credentialSubject.active}}|{{credentialSubject.tags}}</p>';
    const edgeVc = {
      ...vc,
      renderMethod: {
        template: {
          id: 'https://issuer.example/edge.html',
          mediaType: 'text/html',
        },
      },
    };
    expect(await renderHtml(edgeVc)).toBe(
      `${cspMeta}<p>|true|M.Eng., CS</p>`,
    );
  });

  it('returns null when the VC has no HTML template', async () => {
    expect(await renderHtml({credentialSubject: {}})).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('throws when the template link is broken', async () => {
    const broken = {
      ...vc,
      renderMethod: {
        template: {
          id: 'https://issuer.example/missing.html',
          mediaType: 'text/html',
        },
      },
    };
    await expect(renderHtml(broken)).rejects.toThrow('Could not fetch');
  });
});
