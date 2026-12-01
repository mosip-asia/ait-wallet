import {readCredentialFields, text} from './credentialFields';

import {
  aitStudentIdClaims,
  demoStudentIdClaims,
} from './__fixtures__/credentials';

describe('readCredentialFields', () => {
  it('reads issuer-specific student ID fields', () => {
    expect(readCredentialFields(aitStudentIdClaims)).toEqual({
      name: 'Nara Wattanakul',
      identifier: 'st120001',
      program: 'M.Eng Computer Science',
      faculty: 'School of Engineering and Technology',
      affiliation: 'Student',
      studentStatus: 'Active',
      issueDate: '2026-09-17',
      expiryDate: '2026-08-31',
    });
  });

  it('still reads the local demo credential', () => {
    expect(readCredentialFields(demoStudentIdClaims)).toMatchObject({
      name: 'Demo Student',
      identifier: 'DEMO-2026-0002',
      program: 'Computer Science (M.Eng.)',
      affiliation: 'Asian Institute of Technology',
      issueDate: '2026-01-01',
      expiryDate: '',
    });
  });

  it('joins given and family names when there is no full name', () => {
    expect(
      readCredentialFields({
        credentialSubject: {givenName: 'Demo', familyName: 'Student'},
      }).name,
    ).toBe('Demo Student');
  });

  it('falls back to the credential validity dates', () => {
    const {issueDate, expiryDate} = readCredentialFields({
      validFrom: '2026-09-17T00:00:00Z',
      validUntil: '2026-08-31T00:00:00Z',
      credentialSubject: {},
    });
    expect(issueDate).toBe('2026-09-17T00:00:00Z');
    expect(expiryDate).toBe('2026-08-31T00:00:00Z');
  });

  it('returns empty strings for missing claims instead of throwing', () => {
    for (const claims of [null, undefined, {}]) {
      expect(
        Object.values(readCredentialFields(claims)).every(v => v === ''),
      ).toBe(true);
    }
  });
});

describe('text', () => {
  it('ignores objects without a name and trims strings', () => {
    expect(text({foo: 'bar'})).toBe('');
    expect(text('  st120001 ')).toBe('st120001');
    expect(text(42)).toBe('42');
  });
});
