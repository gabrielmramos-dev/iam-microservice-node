export interface RefreshAccessTokenRequest {
  userId: string;
}

export interface RefreshAccessTokenResponse {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: "ADMIN" | "MEMBER";
  };
}
