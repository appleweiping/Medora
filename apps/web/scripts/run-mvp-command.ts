import { readFileSync } from "node:fs";
import {
  confirmExtractedFact,
  correctExtractedFact,
  generateOrRefreshDoctorSummary,
  processInboxTextNote,
  rejectExtractedFact,
} from "../src/server/mvp-flow";

type MvpCommand =
  | {
      command: "processInboxTextNote";
      input: Parameters<typeof processInboxTextNote>[0];
    }
  | {
      command: "generateOrRefreshDoctorSummary";
      input: Parameters<typeof generateOrRefreshDoctorSummary>[0];
    }
  | {
      command: "confirmExtractedFact";
      input: {
        factId: string;
      };
    }
  | {
      command: "rejectExtractedFact";
      input: {
        factId: string;
      };
    }
  | {
      command: "correctExtractedFact";
      input: Parameters<typeof correctExtractedFact>[0];
    };

const command = JSON.parse(readFileSync(0, "utf8")) as MvpCommand;

switch (command.command) {
  case "processInboxTextNote":
    await processInboxTextNote(command.input);
    break;
  case "generateOrRefreshDoctorSummary":
    await generateOrRefreshDoctorSummary(command.input);
    break;
  case "confirmExtractedFact":
    await confirmExtractedFact(command.input.factId);
    break;
  case "rejectExtractedFact":
    await rejectExtractedFact(command.input.factId);
    break;
  case "correctExtractedFact":
    await correctExtractedFact(command.input);
    break;
  default:
    command satisfies never;
    throw new Error("Unsupported MVP command.");
}
