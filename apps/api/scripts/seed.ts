import { seed } from "../src/seed.js";
import { closeDb } from "../src/db.js";
const t = Date.now();
await seed();
console.log("seeded in", Date.now() - t, "ms");
await closeDb();
