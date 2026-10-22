// Writes the synthetic sample exports used by the demo and the tests.
//   npm run samples
import { writeFileSync } from "node:fs";
import { SAMPLE_FIRST_DAY, syntheticReadings, toDexcomClarityCsv, toLibreViewCsv } from "../src/lib/cgm/synthetic";

const dexcom = syntheticReadings({ seed: 42, days: 14, intervalMin: 5, firstDay: SAMPLE_FIRST_DAY });
writeFileSync("public/samples/dexcom-clarity-sample.csv", toDexcomClarityCsv(dexcom));

const libre = syntheticReadings({ seed: 1234, days: 14, intervalMin: 15, firstDay: SAMPLE_FIRST_DAY });
writeFileSync("public/samples/libreview-sample.csv", toLibreViewCsv(libre));

console.log(`dexcom: ${dexcom.length} readings, libre: ${libre.length} readings`);
