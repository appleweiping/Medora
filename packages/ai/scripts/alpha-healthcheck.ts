import { buildAlphaHealthcheck } from "../observability/index.js";

const summary = await buildAlphaHealthcheck();
console.log(JSON.stringify(summary, null, 2));
