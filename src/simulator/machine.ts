// A small pretend Windows computer. Commands really change it: end a
// program and it's gone from the list, forget the old addresses and the
// next ping goes to the right place. So there's no script to follow. You
// can type anything, in any order, and it answers for the state it's in.

export type Machine = {
  name: string;
  user: string;
  /** Its address on the network, or null when nobody has given it one. */
  ip: string | null;
  /** Addresses it remembers, right or wrong. */
  remembers: Record<string, string>;
  /** Drive letter to shared folder. */
  drives: Record<string, string>;
  services: Record<string, { label: string; running: boolean }>;
  programs: { name: string; pid: number; kb: number; frozen?: boolean }[];
  policies: { has: string[]; waiting: string[]; days: number };
  /** Minutes its clock is out by. */
  clockOff: number;
  daysOn: number;
  restarting: boolean;
  files: { path: string; kb: number; note?: string }[];
  /** Space on C: when all of `files` are there. */
  freeKb: number;
  /** Staff accounts you can see from here. */
  accounts: Record<string, { name: string; active: "Yes" | "No" | "Locked"; groups: string[] }>;
};

/** What the network's address book (DNS) says. */
export const NETWORK: Record<string, string> = {
  "files.acmeco.example": "10.10.4.12",
  "crm.acmeco.example": "10.10.4.20",
  "mail.acmeco.example": "10.10.4.15",
  "dc01.acmeco.example": "10.10.4.5",
  "www.acmeco.example": "203.0.113.80",
  "orders.northside.example": "198.51.100.24",
};
/** Nothing past this company's own front door answers today. */
const DOWN = "198.51.100.24";
const GATEWAY = "10.10.6.1";
const OURS = [GATEWAY, "10.10.0.1", ...Object.values(NETWORK).filter((ip) => ip !== DOWN)];

export const newMachine = (changes: Partial<Machine> = {}): Machine =>
  structuredClone({
    name: "DESK-PC",
    user: "desk",
    ip: "10.10.6.21",
    remembers: {},
    drives: { T: "\\\\files\\Team" },
    services: {
      spooler: { label: "Print Spooler", running: true },
      w32time: { label: "Windows Time", running: true },
      wuauserv: { label: "Windows Update", running: true },
    },
    programs: [
      { name: "explorer.exe", pid: 4120, kb: 148220 },
      { name: "OUTLOOK.EXE", pid: 6904, kb: 310664 },
      { name: "msedge.exe", pid: 7388, kb: 402180 },
    ],
    policies: { has: ["Default Domain Policy", "Staff Laptops"], waiting: [], days: 0 },
    clockOff: 0,
    daysOn: 1,
    restarting: false,
    files: [],
    freeKb: 180_000_000,
    accounts: {},
    ...changes,
  });

export type Reply = { output: string; note?: string };
type Run = (machine: Machine, rest: string, words: string[]) => Reply;

const say = (output: string, note?: string): Reply => ({ output, note });
const dots = (label: string, value: string) => `   ${`${label} `.padEnd(33, ". ").slice(0, 33)}: ${value}`;
const number = (value: number) => value.toLocaleString("en-US");

export const freeKb = (machine: Machine) => machine.freeKb - machine.files.reduce((sum, file) => sum + file.kb, 0);

/** Lower case, without quotes or spare spaces, so how it was typed doesn't matter. */
export const tidy = (typed: string) =>
  typed
    .trim()
    .toLowerCase()
    .replace(/[“”"‘’]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^([a-z0-9]+)\.exe\b/, "$1")
    .replace(/^([a-z0-9]+)\//, "$1 /");

/* ---------- the network ---------- */

const isAddress = (text: string) => /^\d+(\.\d+){3}$/.test(text);
const answers = (machine: Machine, ip: string) =>
  ip === "127.0.0.1" || ip === machine.ip || (machine.ip !== null && (OURS.includes(ip) || ip === "8.8.8.8"));

/** Where this computer thinks a name lives. */
function find(machine: Machine, target: string): string | null {
  if (isAddress(target)) return target;
  const full = NETWORK[target] ? target : `${target}.acmeco.example`;
  if (machine.remembers[full]) return machine.remembers[full];
  return machine.ip ? (NETWORK[full] ?? null) : null;
}

const target = (words: string[]) =>
  words.slice(1).find((word, index, all) => !/^[-/]/.test(word) && !(/^[-/][nlwh]$/.test(all[index - 1] ?? "")));

const ping: Run = (machine, _, words) => {
  const name = target(words);
  if (!name) return say("", "Ping needs to know what to ping. Put a name or an address after it.");
  const ip = find(machine, name);
  if (!ip) {
    return say(
      `Ping request could not find host ${name}. Please check the name and try again.`,
      machine.ip ? "No such name here. Check the spelling." : "It can’t look up any name, so it may not be on the network at all.",
    );
  }
  const heading = `Pinging ${isAddress(name) ? ip : `${name} [${ip}]`} with 32 bytes of data:\n`;
  if (answers(machine, ip)) {
    return say(
      heading + `Reply from ${ip}: bytes=32 time=2ms TTL=126\n`.repeat(4) + "\n    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss)",
      "Four sent, four back. It’s switched on, and you can reach it.",
    );
  }
  const line = machine.ip ? "Request timed out.\n" : "PING: transmit failed. General failure.\n";
  return say(
    heading + line.repeat(4) + "\n    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss)",
    isAddress(name) ? "Nothing came back." : `Nothing came back from ${ip}. Is that the right address for it?`,
  );
};

const nslookup: Run = (machine, _, words) => {
  const name = words[1];
  if (!machine.ip) return say("DNS request timed out.\n*** Can't find server address", "It can’t reach the network’s address book (DNS).");
  if (!name) return say("", "Nslookup needs a name after it, such as files.acmeco.example");
  const ip = NETWORK[name] ?? NETWORK[`${name}.acmeco.example`];
  const server = "Server:   dc01.acmeco.example\nAddress:  10.10.4.5\n\n";
  return ip
    ? say(`${server}Name:     ${NETWORK[name] ? name : `${name}.acmeco.example`}\nAddress:  ${ip}`, "This asks the network’s address book (DNS), not the computer’s own memory.")
    : say(`${server}*** dc01.acmeco.example can't find ${name}: Non-existent domain`, "The address book has no such name. Check the spelling.");
};

const tracert: Run = (machine, _, words) => {
  const name = target(words);
  if (!name) return say("", "Tracert needs to know where you’re going. Put a name after it.");
  const ip = find(machine, name);
  if (!ip || !machine.ip) return say(`Unable to resolve target system name ${name}.`);
  const outside = !ip.startsWith("10.");
  const stops = [GATEWAY, "10.10.0.1", ...(outside ? ["203.0.113.1", "192.0.2.17"] : [])];
  const row = (at: number, stop: string) => `  ${at}     2 ms     2 ms     2 ms  ${stop}`;
  const arrives = answers(machine, ip);
  const lines = stops.map((stop, index) => row(index + 1, stop));
  if (arrives) lines.push(row(stops.length + 1, ip));
  else for (let at = 1; at <= 3; at++) lines.push(`  ${stops.length + at}     *        *        *     Request timed out.`);
  return say(
    `Tracing route to ${name} [${ip}]\nover a maximum of 30 hops:\n\n${lines.join("\n")}\n\n${arrives ? "Trace complete." : "^C"}`,
    arrives
      ? "Every stop answered, all the way there."
      : outside
        ? "Stops 1 and 2 are our network. 3 and 4 are the internet. It dies after that, at the other company’s end."
        : "It gets through our network, then nothing lives at that address.",
  );
};

const ipconfig: Run = (machine, rest) => {
  const adapter = "Wireless LAN adapter Wi-Fi:\n\n";
  const address = () =>
    machine.ip
      ? [dots("IPv4 Address", machine.ip), dots("Subnet Mask", "255.255.255.0"), dots("Default Gateway", GATEWAY)]
      : [dots("Autoconfiguration IPv4 Address", "169.254.18.73"), dots("Subnet Mask", "255.255.0.0"), dots("Default Gateway", "")];
  switch (rest) {
    case "":
      return say(
        adapter + address().join("\n"),
        machine.ip
          ? "It has a proper address. The default gateway is the way out to everything else."
          : "An address starting 169.254 is one the computer made up, because the network didn’t give it one.",
      );
    case "/all":
      return say(
        [adapter + dots("Host Name", machine.name), dots("Physical Address", "3C-52-82-1A-90-7E"), dots("DHCP Enabled", "Yes"), ...address(), dots("DNS Servers", machine.ip ? "10.10.4.5" : "")].join("\n"),
        "DHCP is how a network hands out addresses. ‘Yes’ means this computer waits to be given one.",
      );
    case "/release":
      machine.ip = null;
      return say(`${adapter}${dots("Default Gateway", "")}`, "It has given its address back, so it’s off the network until it asks for another.");
    case "/renew":
      machine.ip = "10.10.6.34";
      return say(adapter + address().join("\n"), "It asked the network for an address, and got one.");
    case "/flushdns":
      machine.remembers = {};
      return say("Windows IP Configuration\n\nSuccessfully flushed the DNS Resolver Cache.", "It has forgotten every address it remembered, and will ask again next time.");
    case "/displaydns": {
      const names = Object.entries(machine.remembers);
      return names.length
        ? say(names.map(([name, ip]) => `    ${name}\n    ----------------------------------------\n    A (Host) Record . . . : ${ip}`).join("\n\n"), "The addresses this computer remembers. Compare them with nslookup.")
        : say("Could not display the DNS Resolver Cache.", "It doesn’t remember any.");
    }
    default:
      return say("Error: unrecognized or incomplete command line.", "Ipconfig can take /all, /release, /renew, /flushdns or /displaydns.");
  }
};

/* ---------- accounts, drives and services ---------- */

const DONE = "The command completed successfully.";
const serviceBy = (machine: Machine, name: string) =>
  Object.entries(machine.services).find(([id, { label }]) => id === name || label.toLowerCase() === name);

function startOrStop(machine: Machine, name: string, start: boolean): Reply {
  if (!name) {
    const running = Object.values(machine.services).filter((service) => service.running);
    return say(`These Windows services are started:\n\n${running.map(({ label }) => `   ${label}`).join("\n")}\n\n${DONE}`);
  }
  const found = serviceBy(machine, name);
  if (!found) return say("The service name is invalid.", "The printing one is called spooler, and the clock is w32time.");
  const [, service] = found;
  if (service.running === start) {
    return say(`The ${service.label} service ${start ? "has already been started" : "is not started"}.`);
  }
  service.running = start;
  return say(`The ${service.label} service was ${start ? "started" : "stopped"} successfully.`);
}

function netUse(machine: Machine, words: string[]): Reply {
  const [, , letter, share] = words;
  if (!letter) {
    const drives = Object.entries(machine.drives);
    if (!drives.length) return say("New connections will be remembered.\n\nThere are no entries in the list.", "No network drives at all.");
    return say(
      `Status       Local     Remote                    Network\n${"-".repeat(59)}\n` +
        drives.map(([name, where]) => `OK           ${name}:        ${where.padEnd(26)}Microsoft Windows Network`).join("\n") + `\n${DONE}`,
    );
  }
  const name = letter.match(/^([a-z]):$/)?.[1].toUpperCase();
  if (!name) return say("", "Start with a drive letter and a colon, like t:");
  if (words.includes("/delete")) {
    if (!machine.drives[name]) return say("The network connection could not be found.");
    delete machine.drives[name];
    return say(`${name}: was deleted successfully.`);
  }
  if (!share) return say("", `Now say which folder. It goes after ${name}: and starts with two backslashes.`);
  if (!machine.ip) return say("System error 53 has occurred.\n\nThe network path was not found.");
  if (!/^\\\\files(\.acmeco\.example)?\\team$/.test(share)) {
    return say("System error 67 has occurred.\n\nThe network name cannot be found.", "The team folder is \\\\files\\Team. Those are backslashes, the key near Enter.");
  }
  if (machine.drives[name]) return say("System error 85 has occurred.\n\nThe local device name is already in use.");
  machine.drives[name] = "\\\\files\\Team";
  return say(DONE, `Drive ${name}: is connected.`);
}

function netUser(machine: Machine, words: string[]): Reply {
  const login = words[2];
  if (!login) return say("", "Put a sign-in name after it, such as robin.hale, then /domain.");
  if (!words.includes("/domain")) return say("The user name could not be found.", "Without /domain it only looks at accounts on this one computer.");
  const account = machine.accounts[login];
  if (!account) return say("The user name could not be found.", "Sign-in names are first name, full stop, last name.");
  if (words.includes("/active:yes")) {
    account.active = "Yes";
    return say(DONE, "On, and not locked.");
  }
  if (words.includes("/active:no")) {
    account.active = "No";
    return say(DONE, "That switched the account off.");
  }
  return say(
    [`User name                    ${login}`, `Full Name                    ${account.name}`, `Account active               ${account.active}`, "Password last set            6 weeks ago", "", `Global Group memberships     ${account.groups.map((name) => `*${name}`).join("  ")}`, DONE].join("\n"),
    account.active === "Locked" ? "Locked, from too many wrong passwords. The password itself hasn’t changed." : undefined,
  );
}

const net: Run = (machine, rest, words) => {
  switch (words[1]) {
    case "use":
      return netUse(machine, words);
    case "user":
      return netUser(machine, words);
    case "start":
    case "stop":
      return startOrStop(machine, words.slice(2).join(" "), words[1] === "start");
    default:
      return say(rest ? "The syntax of this command is incorrect." : "The syntax of this command is:\n\nNET [ START | STOP | USE | USER ]", "‘net’ needs another word after it.");
  }
};

const sc: Run = (machine, rest, words) => {
  const [, job, ...name] = words;
  if (job !== "query" || !name.length) return say("", "To look at a service, type sc query and its name, such as sc query spooler");
  const found = serviceBy(machine, name.join(" "));
  if (!found) return say("[SC] EnumQueryServicesStatus:OpenService FAILED 1060:\n\nThe specified service does not exist as an installed service.");
  const [id, { running, label }] = found;
  return say(
    `SERVICE_NAME: ${id}\n        TYPE               : 110  WIN32_OWN_PROCESS\n        STATE              : ${running ? "4  RUNNING" : "1  STOPPED"}`,
    `${label} is ${running ? "running" : "stopped"}.`,
  );
};

/* ---------- programs and settings ---------- */

const tasklist: Run = (machine) =>
  say(
    `Image Name                     PID     Mem Usage\n========================= ======== =============\n` +
      machine.programs.map(({ name, pid, kb }) => `${name.padEnd(25)} ${String(pid).padStart(8)} ${`${number(kb)} K`.padStart(13)}`).join("\n"),
    "Everything that’s running. The last column is how much memory each one is using.",
  );

const taskkill: Run = (machine, rest) => {
  const name = rest.match(/\/im (\S+)/)?.[1];
  const pid = rest.match(/\/pid (\d+)/)?.[1];
  if (!name && !pid) return say("ERROR: Invalid syntax.", "Say which program: /im and its name, or /pid and its number. Tasklist shows both.");
  const program = machine.programs.find((item) => (name ? item.name.toLowerCase() === name : item.pid === Number(pid)));
  if (!program) {
    return say(`ERROR: The process "${name ?? pid}" not found.`, name && !name.endsWith(".exe") ? "Use its full name, with .exe on the end." : undefined);
  }
  if (program.frozen && !/(^| )\/f\b/.test(rest)) {
    return say(`ERROR: The process "${program.name}" with PID ${program.pid} could not be terminated.\nReason: This process can only be terminated forcefully (with /F option).`, "It asked politely, and a frozen program won’t answer.");
  }
  machine.programs = machine.programs.filter((item) => item !== program);
  return say(`SUCCESS: The process "${program.name}" with PID ${program.pid} has been terminated.`, "Closed. Anything that wasn’t saved is lost, so ask the person before you do this.");
};

const systeminfo: Run = (machine) => {
  const used = machine.programs.reduce((sum, { kb }) => sum + kb, 1_600_000) / 1024;
  const days = machine.daysOn;
  return say(
    `Host Name:                 ${machine.name}\nOS Name:                   Microsoft Windows 11 Pro\nSystem Boot Time:          ${days === 0 ? "Just now" : days === 1 ? "Yesterday" : `${days} days ago`}\nTotal Physical Memory:     8,192 MB\nAvailable Physical Memory: ${number(Math.max(190, Math.round(8192 - used)))} MB`,
    "When it last restarted, and how much memory is free. (Windows shows the date. We did the sum.)",
  );
};

const gpresult: Run = (machine, rest) =>
  /^\/r\b/.test(rest)
    ? say(
        `Last time Group Policy was applied: ${machine.policies.days ? `${machine.policies.days} days ago` : "Today"}\n\nApplied Group Policy Objects\n-----------------------------\n${machine.policies.has.map((name) => `    ${name}`).join("\n")}`,
        "Group Policy is how IT sends settings to every computer. This is the list it has picked up.",
      )
    : say("", "Add /r for the short report.");

const gpupdate: Run = (machine) => {
  if (!machine.ip) return say("Computer policy could not be updated successfully.");
  machine.policies = { has: [...machine.policies.has, ...machine.policies.waiting], waiting: [], days: 0 };
  return say("Updating policy...\n\nComputer Policy update has completed successfully.\nUser Policy update has completed successfully.", "It has every setting IT has sent.");
};

const w32tm: Run = (machine, rest) => {
  const { running } = machine.services.w32time;
  if (!running && /^\/(resync|query)/.test(rest)) return say("The following error occurred: The service has not been started. (0x80070426)", "The clock service is stopped. Its name is w32time.");
  if (/^\/resync/.test(rest)) {
    if (!machine.ip) return say("The computer did not resync because no time data was available.");
    machine.clockOff = 0;
    return say("Sending resync command to local computer\nThe command completed successfully.", "The clock now matches the network.");
  }
  if (/^\/stripchart/.test(rest)) {
    const off = `${machine.clockOff < 0 ? "-" : "+"}${String(Math.abs(machine.clockOff) * 60).padStart(2, "0")}.0000000s`;
    return say(`Tracking dc01.acmeco.example [10.10.4.5:123].\nThe current time is right now.\n09:00:00, ${off}`, machine.clockOff ? `Its clock is ${Math.abs(machine.clockOff)} minutes ${machine.clockOff < 0 ? "ahead" : "behind"}.` : "Its clock is right.");
  }
  if (/^\/query \/status/.test(rest)) {
    return say(`Leap Indicator: ${machine.clockOff ? "3(not synchronized)" : "0(no warning)"}\nStratum: ${machine.clockOff ? "0 (unspecified)" : "3"}\nSource: ${machine.clockOff ? "Local CMOS Clock" : "dc01.acmeco.example"}`, machine.clockOff ? "‘Not synchronized’, and it’s trusting its own clock instead of the network’s." : "It takes its time from the network.");
  }
  return say("", "Try w32tm /query /status to look, or w32tm /resync to put it right.");
};

const shutdown: Run = (machine, rest) => {
  if (/(^| )\/a\b/.test(rest)) {
    machine.restarting = false;
    return say("Logoff is cancelled. The scheduled shutdown has been cancelled.");
  }
  if (/(^| )\/s\b/.test(rest)) return say("", "Careful. /s turns it off and leaves it off, and you’re not there to press the button. For a restart, use /r.");
  if (!/(^| )\/r\b/.test(rest)) return say("", "Say what you want: /r is restart. Add /t and a number of seconds to give people time to save.");
  const wait = Number(rest.match(/\/t (\d+)/)?.[1] ?? 30);
  if (wait < 30) return say("", "That gives nobody time to save. Use /t 60 or more when someone’s working on it.");
  Object.assign(machine, { restarting: true, daysOn: 0 });
  machine.programs = machine.programs.filter(({ frozen }) => !frozen);
  return say(`Windows will shut down in ${wait < 60 ? "less than a minute" : `${Math.round(wait / 60)} minute${wait < 90 ? "" : "s"}`}.`, "They see a warning first. To call it off, type shutdown /a");
};

/* ---------- files ---------- */

const folderOf = (path: string) => path.slice(0, path.lastIndexOf("\\")) || "c:";
const backslashes = (text: string) => text.replace(/\//g, "\\").replace(/\\$/, "");

const dir: Run = (machine, rest) => {
  const folder = backslashes(rest || "c:");
  const inside = machine.files.filter(({ path }) => folderOf(path.toLowerCase()) === folder);
  const folders = [...new Set(machine.files.map(({ path }) => folderOf(path)))].filter(
    (path) => path.toLowerCase() !== folder && folderOf(path.toLowerCase()) === folder,
  );
  if (!inside.length && !folders.length && folder !== "c:") return say("File Not Found", "No folder there. dir c:\\ lists the ones to choose from.");
  const rows = [
    ...folders.map((path) => `    <DIR>                     ${path.split("\\").pop()}`),
    ...inside.map(({ path, kb }) => `            ${number(kb).padStart(14)} KB  ${path.split("\\").pop()}`),
  ];
  return say(
    ` Directory of ${folder.toUpperCase()}${folder === "c:" ? "\\" : ""}\n\n${rows.join("\n")}\n\n            ${number(freeKb(machine)).padStart(14)} KB  free`,
    freeKb(machine) < 1_000_000 ? "Look at the last line. There’s almost no space left." : undefined,
  );
};

const del: Run = (machine, rest) => {
  const path = backslashes(rest.replace(/\/[a-z] /g, ""));
  const file = machine.files.find((item) => item.path.toLowerCase() === path);
  if (!rest) return say("The syntax of this command is incorrect.", "Put the file’s whole path after it, starting with c:\\");
  if (!file) return say(`Could Not Find ${path.toUpperCase()}`, "Use the whole path, such as c:\\folder\\file.txt");
  if (file.note) return say("", file.note);
  machine.files = machine.files.filter((item) => item !== file);
  return say("", `Deleted. Windows doesn’t say anything when it works. del skips the Recycle Bin, so there’s no undo.`);
};

/* ---------- everything it knows ---------- */

export const COMMANDS: Record<string, { does: string; run: Run }> = {
  hostname: { does: "Which computer is this?", run: (machine) => say(machine.name) },
  whoami: { does: "Who is signed in?", run: (machine) => say(`acmeco\\${machine.user}`) },
  ipconfig: { does: "Its address on the network", run: ipconfig },
  ping: { does: "Does another computer answer?", run: ping },
  nslookup: { does: "What address does a name have?", run: nslookup },
  tracert: { does: "Every stop on the way there", run: tracert },
  net: { does: "Network drives, accounts and services", run: net },
  sc: { does: "Is a service running?", run: sc },
  tasklist: { does: "What’s running", run: tasklist },
  taskkill: { does: "Close a program", run: taskkill },
  systeminfo: { does: "Last restart, and free memory", run: systeminfo },
  gpresult: { does: "Which of IT’s settings it has", run: gpresult },
  gpupdate: { does: "Fetch IT’s settings", run: gpupdate },
  w32tm: { does: "Look at the clock, or put it right", run: w32tm },
  dir: { does: "What’s in a folder", run: dir },
  del: { does: "Delete a file", run: del },
  shutdown: { does: "Restart", run: shutdown },
};

/** Types a command. Changes the machine it's given. */
export function type(machine: Machine, typed: string): Reply {
  const text = tidy(typed);
  const words = text.split(" ");
  if (words[0] === "help") {
    return say(Object.entries(COMMANDS).map(([name, { does }]) => `${name.toUpperCase().padEnd(14)} ${does}`).join("\n"));
  }
  const command = Object.hasOwn(COMMANDS, words[0]) ? COMMANDS[words[0]] : null;
  if (!command) {
    return say(
      `'${typed.trim().split(" ")[0]}' is not recognized as an internal or external command,\noperable program or batch file.`,
      "Windows doesn’t know that one, and nothing is broken. Check the spelling, or type help.",
    );
  }
  return command.run(machine, words.slice(1).join(" "), words);
}
