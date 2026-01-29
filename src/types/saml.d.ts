export interface SAMLProfile {
  nameID?: string;
  nameIDFormat?: string;
  sessionIndex?: string;
  [key: string]: any;
}

export interface SAMLAttributes {
  email?: string;
  name: string; // Always has fallback in mapSAMLAttributes
  role?: string;
}
