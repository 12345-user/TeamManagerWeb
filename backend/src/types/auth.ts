export interface JwtPayload {
  /** JWT 内的用户标识：按你的要求从 int 改为 string */
  userId: string;
  role: "ADMIN" | "EMPLOYEE";
}

export interface RequestUser extends JwtPayload {
  name: string;
}
