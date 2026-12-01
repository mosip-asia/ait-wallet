/**
 * Reads the fields the AIT credential card shows from a credential's claims,
 * whichever shape the issuer used.
 *
 * Two shapes reach the wallet today:
 * - the real AIT Student ID from Inji Certify (ait-issuer-platform,
 *   deploy/ait/certify/credentials/ait-student-id.json):
 *   credentialSubject.{fullName, studentId, academicProgram, faculty,
 *   affiliation, studentStatus, issueDate, expiryDate}
 * - the local demo issuer (tools/local-issuer):
 *   credentialSubject.{name | givenName + familyName, identifier}, about.name
 *
 * The real names are read first; the demo names are fallbacks. Anything
 * missing comes back as '' so the card can simply hide that line.
 */

export interface CredentialFields {
  name: string;
  identifier: string;
  program: string;
  faculty: string;
  affiliation: string;
  studentStatus: string;
  issueDate: string;
  expiryDate: string;
}

type Claims = Record<string, any> | null | undefined;

/** Strings and numbers as text; objects with a `name` (schema.org style) as that name. */
export function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object' && 'name' in value) {
    return text((value as {name: unknown}).name);
  }
  return '';
}

function first(...values: unknown[]): string {
  for (const value of values) {
    const found = text(value);
    if (found) return found;
  }
  return '';
}

export function readCredentialFields(claims: Claims): CredentialFields {
  const subject: Record<string, any> = claims?.credentialSubject ?? claims ?? {};
  const joinedName = [
    text(subject.givenName ?? subject.given_name),
    text(subject.familyName ?? subject.family_name),
  ]
    .filter(Boolean)
    .join(' ');

  return {
    name: first(subject.fullName, subject.full_name, subject.name) || joinedName,
    identifier: first(
      subject.studentId,
      subject.student_id,
      subject.identifier,
    ),
    program: first(
      subject.academicProgram,
      subject.academic_program,
      claims?.about,
      subject.about,
    ),
    faculty: first(subject.faculty, subject.school),
    affiliation: first(subject.affiliation),
    studentStatus: first(subject.studentStatus, subject.student_status),
    issueDate: first(
      subject.issueDate,
      claims?.validFrom,
      claims?.issuanceDate,
      claims?.iat,
    ),
    expiryDate: first(
      subject.expiryDate,
      claims?.validUntil,
      claims?.expirationDate,
      claims?.exp,
    ),
  };
}
