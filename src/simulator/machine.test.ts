import { describe, expect, it } from "vitest";
import { SITUATIONS, isSolved, nextClue } from "./data/situations";
import { COMMANDS, NETWORK, newMachine, tidy, type } from "./machine";

describe("command prompt practice", () => {
  it.each(SITUATIONS.map((item) => [item.id, item] as const))("%s is solved by following its hints", (_, situation) => {
    const machine = newMachine(situation.computer);
    const typed: string[] = [];
    expect(isSolved(situation, machine, typed)).toBe(false);
    for (let turns = 0; !isSolved(situation, machine, typed); turns++) {
      expect(turns, "the hints go round in circles").toBeLessThan(6);
      const clue = nextClue(situation, machine, typed)!;
      const reply = type(machine, clue.example);
      typed.push(tidy(clue.example));
      expect(reply.output + reply.note).not.toMatch(/not recognized|ERROR|syntax|Could Not/);
      expect(nextClue(situation, machine, typed)).not.toBe(clue);
    }
    expect(situation.why.options[situation.why.right]).toBeDefined();
  });

  it("gives every situation a command from the list in help", () => {
    for (const { clues } of SITUATIONS) for (const { example } of clues) expect(COMMANDS).toHaveProperty(example.split(" ")[0]);
  });
});

describe("the pretend computer", () => {
  it("really changes when you type", () => {
    const machine = newMachine();
    type(machine, "ipconfig /release");
    expect(type(machine, "ping files.acmeco.example").output).toMatch(/could not find host/);
    type(machine, "IPCONFIG/renew");
    expect(type(machine, "ping files").output).toMatch(/Received = 4/);
    type(machine, "net stop spooler");
    expect(type(machine, 'sc query "Print Spooler"').output).toMatch(/STOPPED/);
  });

  it("goes to the address it remembers, until it forgets", () => {
    const machine = newMachine({ remembers: { "files.acmeco.example": "10.10.9.99" } });
    expect(type(machine, "ping files.acmeco.example").output).toMatch(/10\.10\.9\.99[^]*timed out/);
    expect(type(machine, "nslookup files.acmeco.example").output).toContain(NETWORK["files.acmeco.example"]);
    type(machine, "ipconfig /flushdns");
    expect(type(machine, "ping -n 4 files.acmeco.example").output).toContain("10.10.4.12");
  });

  it("won't delete someone's work, or restart without warning", () => {
    const { computer } = SITUATIONS.find(({ id }) => id === "disk")!;
    const machine = newMachine(computer);
    type(machine, "del c:\\designs\\shop-front.psd");
    expect(machine.files).toHaveLength(4);
    type(machine, "shutdown /r /t 0");
    expect(machine.restarting).toBe(false);
    type(machine, "shutdown /r /t 60");
    expect(machine.restarting).toBe(true);
  });

  it("only force-closes a frozen program", () => {
    const { computer } = SITUATIONS.find(({ id }) => id === "frozen")!;
    const machine = newMachine(computer);
    expect(type(machine, "taskkill /im excel.exe").output).toMatch(/forcefully/);
    expect(type(machine, "taskkill /im excel").output).toMatch(/not found/);
    expect(type(machine, "taskkill /f /pid 8812").output).toMatch(/SUCCESS/);
  });

  it("copes with anything", () => {
    const machine = newMachine();
    for (const name of Object.keys(COMMANDS)) {
      for (const rest of ["", " /?", " nonsense", " / / /"]) expect(typeof type(machine, name + rest).output).toBe("string");
    }
    expect(type(machine, "constructor").output).toMatch(/not recognized/);
  });
});
