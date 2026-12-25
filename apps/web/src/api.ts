export class Api {
  constructor(private token: string | null = null, private base = "") {}
  static async login(username: string, password: string, base = "") {
    const r = await fetch(base + "/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password }) });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error ?? "sign-in failed");
    return new Api(body.token, base);
  }
  async q<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const r = await fetch(this.base + "/graphql", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` }, body: JSON.stringify({ query, variables }) });
    const body = await r.json();
    if (body.errors?.length) throw new Error(body.errors[0].message);
    return body.data as T;
  }
}
