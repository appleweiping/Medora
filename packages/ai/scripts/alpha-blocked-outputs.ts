import { listAlphaBlockedOutputs } from "../observability/index.js";

const outputs = await listAlphaBlockedOutputs();
console.log(JSON.stringify(outputs, null, 2));
