#!/usr/bin/env bash
# Plants one bug at a time in the API and checks that the tests catch it.
cd "$(dirname "$0")/../apps/api"
caught=0; total=0
plant() { # file, sed expression, name
  cp "$1" /tmp/orig; sed -i "$2" "$1"
  if cmp -s "$1" /tmp/orig; then echo "NOT APPLIED: $3"; return; fi
  total=$((total+1))
  if npx vitest run >/dev/null 2>&1; then echo "MISSED: $3"; else echo "caught: $3"; caught=$((caught+1)); fi
  cp /tmp/orig "$1"
}
plant src/auth.ts 's/`${alias}.id = @scopeStore`/"1 = 1"/' "store manager scope removed"
plant src/auth.ts 's/`${alias}.district_id = @scopeDistrict`/"1 = 1"/' "district scope removed"
plant src/auth.ts 's/c.role !== "analyst"/true/' "analysts see partner names"
plant src/auth.ts 's/jwt.verify(header.slice(7), SECRET, { algorithms: \["HS256"\] })/jwt.decode(header.slice(7))/' "token signature not checked"
plant src/app.ts 's/f.n >= 5/f.n >= 500/' "no sign-in lockout"
plant src/agent.ts 's/if (!KEYS.has(k)) return/if (false) return/' "extra plan fields accepted"
plant src/agent.ts 's/if (outside.length) return/if (false) return/' "out-of-scope stores in plan allowed"
plant src/agent.ts 's/|| (o.days as number) > MAX_DAYS//' "no day limit"
plant src/queries.ts 's/if (!allowed.recordset.length) throw/if (false) throw/' "summary access check removed"
plant src/queries.ts 's/if (exists.recordset.length) throw/if (false) throw/' "partner access check removed"
echo "planted bugs caught: $caught/$total"
