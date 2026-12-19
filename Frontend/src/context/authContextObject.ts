import { createContext } from 'react';
import type {
  AuthSessionResponse,
  RequestOtpResponse,
} from '../api/auth';
import type { Channel, User } from '../types';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  accessToken: string | null;
  requestOtp: (
    channel: Channel,
    identifier: string
  ) => Promise<RequestOtpResponse>;
  verifyOtp: (
    channel: Channel,
    identifier: string,
    code: string
  ) => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);