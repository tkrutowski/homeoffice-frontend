/** Lekki DTO z GET /v1/user/names — dostępny dla każdego zalogowanego użytkownika (bez ROLE_ADMIN). */
export interface UserName {
  id: number;
  firstName: string;
  lastName: string;
}

/** Dane zalogowanego użytkownika z GET /v1/user/me — jak UserName, ale z username (self-service, bez ROLE_ADMIN). */
export interface SelfUser extends UserName {
  username: string;
}

// Rozszerzenie JwtPayload
export interface CustomJwtPayload extends Record<string, unknown> {
  iss?: string;
  sub: string;
  aud?: string[] | string;
  exp: number;
  nbf?: number;
  iat: number;
  jti?: string;
  authorities: string[];
}

//Axios Error
export interface ResponseData {
  message: string;
}
