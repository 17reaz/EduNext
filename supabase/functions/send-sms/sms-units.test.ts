import { getSmsUnits } from "./sms-units.ts";
import { it } from "vitest";

it("GSM-7 basic text uses 160/153 septet boundaries", () => {
  if (getSmsUnits("a".repeat(160)) !== 1) throw new Error("160 GSM-7 septets should fit one SMS");
  if (getSmsUnits("a".repeat(161)) !== 2) throw new Error("161 GSM-7 septets should use two SMS");
});

it("GSM-7 extension characters consume two septets", () => {
  if (getSmsUnits("^".repeat(80)) !== 1) throw new Error("80 extension characters should fit one SMS");
  if (getSmsUnits("^".repeat(81)) !== 2) throw new Error("81 extension characters should use two SMS");
});

it("Bengali text uses UCS-2 70/67 code-unit boundaries", () => {
  if (getSmsUnits("ক".repeat(70)) !== 1) throw new Error("70 Bengali code units should fit one SMS");
  if (getSmsUnits("ক".repeat(71)) !== 2) throw new Error("71 Bengali code units should use two SMS");
});

it("supplementary emoji consume two UCS-2 code units each", () => {
  if (getSmsUnits("😀".repeat(35)) !== 1) throw new Error("35 emoji should fit one UCS-2 SMS");
  if (getSmsUnits("😀".repeat(36)) !== 2) throw new Error("36 emoji should use two UCS-2 SMS");
});
