import { describe, expect, it } from "vitest";
import { DESK_ITEMS } from "./data/desk-items";
import { FLOORS, LIGHTS } from "./data/lights-on";
import { PAY, STARTING_BUDGET, budget, earned, notes } from "./desk";
import { correction, light } from "./lights";
import { TICKETS } from "./world";

describe("desk budget", () => {
  it("pays once for each ticket, and more for a clean one", () => {
    expect(earned({}, {})).toBe(STARTING_BUDGET);
    expect(earned({ "CALL-01": "solved" }, {})).toBe(STARTING_BUDGET + PAY.solved);
    expect(earned({ "CALL-01": "clean" }, {})).toBe(STARTING_BUDGET + PAY.clean);
  });

  it("ignores saved scores for tickets that no longer exist", () => {
    expect(earned({ GONE: "clean" }, {})).toBe(STARTING_BUDGET);
  });

  it("pays for lights you turned on yourself, not ones you were shown", () => {
    expect(earned({}, { "files-1": "own", "files-2": "shown" })).toBe(STARTING_BUDGET + PAY.light);
  });

  it("can buy everything before every ticket is done", () => {
    const everything = DESK_ITEMS.reduce((total, item) => total + item.price, 0);
    expect(earned(Object.fromEntries(TICKETS.map((t) => [t.id, "solved" as const])), {})).toBeGreaterThan(everything);
    expect(budget({}, { owned: ["mug"], lit: {} })).toBe(STARTING_BUDGET - 10);
  });

  it("only hangs up notes from clean tickets", () => {
    expect(notes({ "CALL-01": "clean", "CALL-02": "solved" }).map((note) => note.id)).toEqual(["CALL-01"]);
  });
});

describe("lights on", () => {
  it.each(LIGHTS.map((item) => [item.id, item] as const))("%s accepts its own example", (_, item) => {
    expect(correction(item, item.example)).toBeNull();
    expect(correction(item, `  ${item.example.toUpperCase()} `)).toBeNull();
  });

  it("gives every light its own id, six to a floor", () => {
    expect(new Set(LIGHTS.map((item) => item.id)).size).toBe(LIGHTS.length);
    for (const floor of FLOORS) expect(floor.lights).toHaveLength(6);
  });

  it("never says a nearly right answer is right, and explains it", () => {
    const [, , gateway] = FLOORS[0].lights;
    expect(correction(gateway, "ping")).toMatch(/say what to ping/);
    expect(correction(gateway, "ping 10.10.6.10")).toMatch(/isn’t quite right/);
    expect(correction(gateway, "tasklist")).toMatch(/lists what’s running/);
    expect(correction(gateway, "constructor")).toMatch(/doesn’t know/);
  });

  it("accepts the other ways Windows lets you type it", () => {
    const kill = LIGHTS.find((item) => item.id === "slow-3")!;
    for (const typed of ["taskkill /f /im excel.exe", "taskkill /pid 8812 /f"]) expect(correction(kill, typed)).toBeNull();
    expect(correction(kill, "taskkill /im excel.exe")).toMatch(/Add \/f/);
    expect(correction(LIGHTS.find((item) => item.id === "files-6")!, "ipconfig/flushdns")).toBeNull();
  });

  it("keeps a light you earned when you look at the answer later", () => {
    expect(light({ a: "own" }, "a", true)).toEqual({ a: "own" });
    expect(light({ a: "shown" }, "a", false)).toEqual({ a: "own" });
  });
});
