// How a ticket should be filed. These are the fields ServiceNow asks for
// on an incident, with choices most service desks would recognise.

export const CATEGORIES = [
  "Account and access",
  "Software",
  "Hardware",
  "Network",
  "Database",
  "Security",
  "Inquiry / Help",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const RESOLUTION_CODES = [
  "Solution provided",
  "Workaround provided",
  "Resolved by caller",
  "Duplicate",
  "No resolution provided",
] as const;
export type ResolutionCode = (typeof RESOLUTION_CODES)[number];

type Filing = { categories: Category[]; codes?: ResolutionCode[] };

/** What a careful analyst would pick. The first one is suggested in the review. */
export const FILING: Record<string, Filing> = {
  INC0000001: { categories: ["Network", "Hardware"], codes: ["Workaround provided"] },
  INC0000002: { categories: ["Account and access"] },
  INC0000003: { categories: ["Hardware"] },
  INC0000004: { categories: ["Software"] },
  INC0000005: { categories: ["Network"] },
  INC0000006: { categories: ["Hardware"] },
  INC0000007: { categories: ["Account and access", "Database"] },
  INC0000008: { categories: ["Account and access"] },
  INC0000009: { categories: ["Network", "Software"] },
  INC0000010: { categories: ["Network", "Hardware"] },
  INC0000011: { categories: ["Software", "Hardware"] },
  INC0000012: { categories: ["Database", "Software", "Account and access", "Inquiry / Help"] },
  INC0000013: { categories: ["Network", "Inquiry / Help"] },
  "CALL-01": { categories: ["Network", "Software"] },
  "CALL-02": { categories: ["Software"] },
  "CALL-03": { categories: ["Hardware", "Network"] },
  "CALL-04": { categories: ["Account and access"] },
  "CALL-05": { categories: ["Account and access"] },
  "CALL-06": { categories: ["Network"] },
  "CALL-07": { categories: ["Software"] },
  "CALL-08": { categories: ["Hardware"] },
  "CALL-09": { categories: ["Account and access"] },
  "CALL-10": { categories: ["Account and access", "Security"] },
  "CALL-11": { categories: ["Software"] },
  "CALL-12": { categories: ["Software"] },
  "CALL-13": { categories: ["Hardware", "Software"] },
  "CALL-14": { categories: ["Security"] },
  "CALL-15": { categories: ["Software"] },
  "CALL-16": { categories: ["Network", "Hardware"] },
  "CALL-17": { categories: ["Software"] },
  "CALL-18": { categories: ["Account and access", "Security"] },
  "CALL-19": { categories: ["Account and access"] },
  "CALL-20": { categories: ["Account and access", "Security"] },
  "CALL-21": { categories: ["Network", "Software"] },
  "CALL-22": { categories: ["Software", "Hardware"] },
  "CALL-23": { categories: ["Account and access", "Software"] },
  "CALL-24": { categories: ["Software"] },
};
