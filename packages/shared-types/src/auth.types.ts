/**
 * Public/authenticated user profile returned by API endpoints.
 * Excludes sensitive fields such as `passwordHash`.
 */
export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Lightweight user representation used in member, assignee, and author references.
 */
export interface UserSummary {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

/**
 * Payload for `POST /api/v1/auth/register`.
 */
export interface RegisterRequest {
  email: string;
  name: string;
  password: string;
}

/**
 * Payload for `POST /api/v1/auth/login`.
 */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Payload for `POST /api/v1/auth/refresh`.
 */
export interface RefreshTokenRequest {
  refreshToken: string;
}

/**
 * Payload for `POST /api/v1/auth/logout`.
 */
export interface LogoutRequest {
  refreshToken?: string;
  allSessions?: boolean;
}

/**
 * Payload for `PATCH /api/v1/users/me`.
 */
export interface UpdateProfileRequest {
  name?: string;
  avatarUrl?: string | null;
}

/**
 * Payload for `PATCH /api/v1/users/me/password`.
 */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/**
 * Token pair returned upon authentication or token refresh.
 */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

/**
 * Response contract for `POST /api/v1/auth/register` and `POST /api/v1/auth/login`.
 */
export interface AuthSessionResponse {
  user: UserProfile;
  tokens: AuthTokens;
}

/**
 * Response contract for `POST /api/v1/auth/refresh`.
 */
export type RefreshTokenResponse = AuthTokens;

/**
 * Response contract for `POST /api/v1/auth/logout`.
 */
export interface LogoutResponse {
  loggedOut: boolean;
}

/**
 * Response contract for `PATCH /api/v1/users/me/password`.
 */
export interface ChangePasswordResponse {
  passwordUpdated: boolean;
}

/**
 * Claims encoded inside Cadence JWT access tokens.
 */
export interface JwtAccessPayload {
  sub: string;
  email: string;
  type: 'access';
  iat?: number;
  exp?: number;
}

/**
 * Authenticated user context attached to protected API requests.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
}
