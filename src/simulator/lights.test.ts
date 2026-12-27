import { describe, expect, it } from "vitest";
import { FLOORS, LIGHTS } from "./data/lights-on";
import { correction, light } from "./lights";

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
