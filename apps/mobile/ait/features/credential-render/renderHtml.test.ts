import {renderHtml} from './renderHtml';

const files: Record<string, string> = {
  'https://issuer.example/student-id.html':
    '<p>{{labels.credentialSubject.name}}: {{credentialSubject.name}}</p><p>{{about}}</p>',
  'https://issuer.example/student-id.json': JSON.stringify({
    properties: {credentialSubject: {properties: {name: {title: 'Name'}}}},
  }),
};

beforeEach(() => {
  (global as any).fetch = jest.fn(async (url: string) => ({
    ok: url in files,
    text: async () => files[url],
  }));
});
afterEach(() => delete (global as any).fetch);

const vc = {
  credentialSubject: {name: 'Nisha <b>Gurung</b>'},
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

describe('renderHtml', () => {
  it('fills the template with VC values and schema labels', async () => {
    expect(await renderHtml(vc)).toBe(
      '<p>Name: Nisha &lt;b&gt;Gurung&lt;/b&gt;</p><p>Computer Science (M.Eng.)</p>',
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
