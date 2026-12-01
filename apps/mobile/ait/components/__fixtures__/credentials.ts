// Synthetic issuer-style claims for display compatibility tests.
// Sample payloads only: these do not define or validate credential schemas.
export const aitStudentIdClaims = {
  issuer: 'did:key:z6Mk-ait',
  validFrom: '2026-09-17T00:00:00Z',
  validUntil: '2026-08-31T00:00:00Z',
  credentialSubject: {
    id: 'did:jwk:holder',
    studentId: 'st120001',
    fullName: 'Nara Wattanakul',
    affiliation: 'Student',
    faculty: 'School of Engineering and Technology',
    academicProgram: 'M.Eng Computer Science',
    studentStatus: 'Active',
    issueDate: '2026-09-17',
    expiryDate: '2026-08-31',
  },
};

// Shape produced by the local demo issuer (tools/local-issuer).
export const demoStudentIdClaims = {
  issuer: {name: 'AIT'},
  id: 'urn:credential:123',
  issuanceDate: '2026-01-01',
  about: {type: 'Course', name: 'Computer Science (M.Eng.)'},
  credentialSubject: {
    name: 'Demo Student',
    identifier: 'DEMO-2026-0002',
    affiliation: {
      type: 'EducationalOrganization',
      name: 'Asian Institute of Technology',
    },
  },
};
