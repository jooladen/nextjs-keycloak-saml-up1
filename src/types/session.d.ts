export interface SessionData {
  user?: {
    id: string;
    email: string;
    name: string;
    role: 'admin' | 'user';
  };
  saml?: {
    sessionIndex: string;
    nameID: string;
    nameIDFormat: string;
  };
  metadata?: {
    loginAt: number;
    expiresAt: number;
  };
}
