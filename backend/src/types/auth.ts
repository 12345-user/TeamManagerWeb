export interface JwtPayload {
  userId: number;
  role: "ADMIN" | "EMPLOYEE";
}

export interface RequestUser extends JwtPayload {
  name: string;
}
