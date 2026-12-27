import { freeKb, type Machine } from "../machine";

// Command prompt practice: real situations where a command is the quickest
// way to the answer. You're connected to someone's computer (see
// machine.ts) and can type whatever you like. The steps here are only for
// the hints. What counts is that it's fixed.

export type Clue = {
  /** What's worth finding out next. */
  want: string;
  hint: string;
  example: string;
  /** Found out by typing this, or true of the computer. */
  done: RegExp | ((machine: Machine) => boolean);
};

export type Situation = {
  id: string;
  person: string;
  title: string;
  /** What they say. */
  says: string;
  goal: string;
  computer: Partial<Machine>;
  clues: Clue[];
  /** Left out when there's nothing to fix, only something to find out. */
  fixed?: (machine: Machine) => boolean;
  thanks: string;
  /** Asked once it's fixed, because knowing why is half the job. */
  why: { question: string; options: string[]; right: number; because: string };
};

const staff = (name: string, ...groups: string[]) => ({ name, groups: ["All staff", ...groups] });

export const SITUATIONS: Situation[] = [
  {
    id: "no-network",
    person: "Avery",
    title: "Back from holiday, and nothing loads",
    says: "I’ve been away for two weeks. The Wi-Fi says I’m connected, but no websites load and my email is stuck.",
    goal: "Get Avery’s laptop back on the network.",
    computer: { name: "AVERY-LT", user: "avery.cole", ip: null },
    clues: [
      {
        want: "Does the laptop have a proper address on the network?",
        hint: "The command is ‘IP configuration’, shortened, with no space.",
        example: "ipconfig",
        done: /^ipconfig( \/all)?$/,
      },
      {
        want: "It made its own address up. Ask the network for a real one.",
        hint: "The same command, then a slash and a word. You do this to a library book.",
        example: "ipconfig /renew",
        done: (machine) => machine.ip !== null,
      },
      {
        want: "Check it can reach something now.",
        hint: "‘ping’, then a server’s name, such as files.acmeco.example",
        example: "ping files.acmeco.example",
        done: /^(ping|tracert) /,
      },
    ],
    fixed: (machine) => machine.ip !== null,
    thanks: "Everything’s loading at once. 214 emails. Lucky me.",
    why: {
      question: "Why did nothing load?",
      options: ["The Wi-Fi was broken", "The laptop had no real address on the network", "Avery’s password had expired"],
      right: 1,
      because: "169.254 at the start means the laptop asked for an address and nobody answered. Renewing makes it ask again.",
    },
  },
  {
    id: "frozen",
    person: "Kit",
    title: "Excel has frozen and won’t close",
    says: "Excel froze and the whole computer is crawling. I’ve pressed the X about fifty times. My work is saved, I just need it gone!",
    goal: "Close Excel without restarting the computer.",
    computer: {
      name: "KIT-PC",
      user: "kit.lawson",
      daysOn: 4,
      programs: [
        { name: "explorer.exe", pid: 4120, kb: 148220 },
        { name: "OUTLOOK.EXE", pid: 6904, kb: 310664 },
        { name: "EXCEL.EXE", pid: 8812, kb: 5904112, frozen: true },
      ],
    },
    clues: [
      {
        want: "See what’s running, and what’s using all the memory.",
        hint: "Windows calls a running program a task. The command is ‘task’ and ‘list’, joined.",
        example: "tasklist",
        done: /^tasklist/,
      },
      {
        want: "Close Excel. It’s frozen, so it will need forcing.",
        hint: "‘task’ and ‘kill’, joined. Then /im and the program’s full name, and /f to force it.",
        example: "taskkill /im excel.exe /f",
        done: (machine) => !machine.programs.some(({ name }) => name === "EXCEL.EXE"),
      },
    ],
    fixed: (machine) => !machine.programs.some(({ name }) => name === "EXCEL.EXE"),
    thanks: "It’s gone, and everything’s quick again!",
    why: {
      question: "What should you always ask before forcing a program to close?",
      options: ["Is your work saved?", "Are you an administrator?", "When did you last restart?"],
      right: 0,
      because: "Forcing a program shut throws away anything that wasn’t saved. Kit told you it was, so this was safe.",
    },
  },
  {
    id: "printing",
    person: "Noor",
    title: "Nothing prints, but only for one person",
    says: "I’ve sent this to the printer nine times. Everyone around me is printing fine. I don’t even get an error.",
    goal: "Get Noor printing.",
    computer: {
      name: "NOOR-PC",
      user: "noor.aziz",
      services: {
        spooler: { label: "Print Spooler", running: false },
        w32time: { label: "Windows Time", running: true },
        wuauserv: { label: "Windows Update", running: true },
      },
    },
    clues: [
      {
        want: "The printer is fine, so look at Noor’s computer. Is the part of Windows that handles printing running?",
        hint: "It’s a service called the spooler. Use sc query, then its name.",
        example: "sc query spooler",
        done: /^(sc query (spooler|print spooler)|net start)$/,
      },
      {
        want: "It’s stopped. Start it.",
        hint: "‘net’, then what you want it to do, then the service’s name.",
        example: "net start spooler",
        done: (machine) => machine.services.spooler.running,
      },
    ],
    fixed: (machine) => machine.services.spooler.running,
    thanks: "It’s printing! All nine copies. Oh no.",
    why: {
      question: "What was wrong?",
      options: ["The printer was offline", "The Print Spooler had stopped", "Noor wasn’t allowed to print"],
      right: 1,
      because: "The spooler is the queue between a computer and its printers. When it stops, everything you print just waits.",
    },
  },
  {
    id: "locked",
    person: "Robin",
    title: "Locked out, two minutes before a presentation",
    says: "It says my account is locked! I know my password, my hands were just shaking. I present in two minutes. I’ve shown Jordan my staff card.",
    goal: "Unlock Robin’s account. You’re on your own computer for this one.",
    computer: {
      accounts: {
        "robin.hale": { ...staff("Robin Hale", "Projects-Share-Edit"), active: "Locked" },
        "avery.cole": { ...staff("Avery Cole", "Sales"), active: "Yes" },
      },
    },
    clues: [
      {
        want: "Look at Robin’s account first. The sign-in name is robin.hale",
        hint: "‘net user’, then the sign-in name, then /domain so it asks the whole company and not only this computer.",
        example: "net user robin.hale /domain",
        done: /^net user robin\.hale \/domain$/,
      },
      {
        want: "It’s locked. Make it active again.",
        hint: "The same command, with /active:yes on the end.",
        example: "net user robin.hale /domain /active:yes",
        done: (machine) => machine.accounts["robin.hale"].active === "Yes",
      },
    ],
    fixed: (machine) => machine.accounts["robin.hale"].active === "Yes",
    thanks: "I’m in! Wish me luck.",
    why: {
      question: "Why not just reset the password?",
      options: ["It takes an hour", "Robin knows it, so only the lock was in the way", "Only a manager can reset it"],
      right: 1,
      because: "Unlocking keeps the same password. A reset would have given Robin a new one to type, with shaking hands, everywhere.",
    },
  },
  {
    id: "old-address",
    person: "Lane",
    title: "The shared files won’t open",
    says: "The internet works, my email works, but the shared files won’t open. Everyone else can get in. Did you move something last night?",
    goal: "Get Lane back into the shared files.",
    computer: {
      name: "LANE-LT",
      user: "lane.cooper",
      remembers: { "files.acmeco.example": "10.10.9.99" },
      drives: {},
    },
    clues: [
      {
        want: "Can the laptop reach the file server? It’s called files.acmeco.example",
        hint: "‘ping’, then the server’s name.",
        example: "ping files.acmeco.example",
        done: /^(ping|tracert) (-\w+ (\d+ )?)*files/,
      },
      {
        want: "No answer from 10.10.9.99. Is that really where the file server is? Ask the network’s address book (DNS).",
        hint: "‘Name server look up’: ns, then lookup, joined. Then the server’s name.",
        example: "nslookup files.acmeco.example",
        done: /^nslookup files/,
      },
      {
        want: "The laptop remembers an old address. Make it forget.",
        hint: "ipconfig, then a slash, with ‘flush’ and ‘dns’ joined together.",
        example: "ipconfig /flushdns",
        done: (machine) => !machine.remembers["files.acmeco.example"],
      },
    ],
    fixed: (machine) => !machine.remembers["files.acmeco.example"],
    thanks: "There they are. So you did move something!",
    why: {
      question: "What was wrong?",
      options: ["The file server was down", "Lane’s laptop was going to the server’s old address", "Lane wasn’t in the right group"],
      right: 1,
      because: "Ping and nslookup gave two different addresses for one name. That’s the sign of an old one being remembered.",
    },
  },
  {
    id: "drive",
    person: "Emery",
    title: "The T drive has gone",
    says: "My T drive has vanished. The whole team’s work is on there. Please tell me it isn’t deleted.",
    goal: "Put drive T back. The team’s folder is \\\\files\\Team",
    computer: { name: "EMERY-PC", user: "emery.scott", drives: {} },
    clues: [
      {
        want: "Which network drives does this computer have?",
        hint: "Two short words. ‘net’, and what you do with a drive.",
        example: "net use",
        done: /^net use$/,
      },
      {
        want: "None. Before you promise anything, is the file server there?",
        hint: "‘ping’, then files.acmeco.example",
        example: "ping files.acmeco.example",
        done: /^(ping|tracert) (-\w+ (\d+ )?)*files/,
      },
      {
        want: "It’s there. Connect the folder as drive T again.",
        hint: "‘net use’, then t: and then the folder, \\\\files\\Team",
        example: "net use t: \\\\files\\Team",
        done: (machine) => Boolean(machine.drives.T),
      },
    ],
    fixed: (machine) => Boolean(machine.drives.T),
    thanks: "It’s all there. I can breathe again.",
    why: {
      question: "Were the files ever in danger?",
      options: ["Yes, they had to be restored", "No, T is only a shortcut to a folder on a server"],
      right: 1,
      because: "The files live on the server. A drive letter is a shortcut to them, so losing it loses nothing. Say so early.",
    },
  },
  {
    id: "policy",
    person: "Sage",
    title: "Everyone got the new printer except one",
    says: "Everyone on floor 3 got the new printer this morning. I didn’t. I’ve tried being patient.",
    goal: "Get IT’s new printer setting onto Sage’s computer.",
    computer: {
      name: "SAGE-LT",
      user: "sage.turner",
      daysOn: 41,
      policies: { has: ["Default Domain Policy", "Staff Laptops"], waiting: ["Floor 3 Printer"], days: 41 },
    },
    clues: [
      {
        want: "IT sends settings out with Group Policy. Which ones has this computer picked up?",
        hint: "‘gp’ joined to ‘result’. Then /r for the short report.",
        example: "gpresult /r",
        done: /^gpresult \/r/,
      },
      {
        want: "It hasn’t checked for 41 days. Make it fetch them now.",
        hint: "‘gp’ again, joined to ‘update’. Then /force, to fetch every one.",
        example: "gpupdate /force",
        done: (machine) => machine.policies.has.includes("Floor 3 Printer"),
      },
    ],
    fixed: (machine) => machine.policies.has.includes("Floor 3 Printer"),
    thanks: "It’s just popped up. Finally, one of the gang.",
    why: {
      question: "Why did Sage miss out?",
      options: ["The printer was full", "Sage’s computer hadn’t picked up new settings for weeks", "Sage wasn’t on floor 3"],
      right: 1,
      because: "Computers check for new settings when they start and every couple of hours, but only on the office network. This one had missed out.",
    },
  },
  {
    id: "clock",
    person: "Skyler",
    title: "The right password, and still no",
    says: "It won’t let me into anything at work. I know the password is right, because my phone takes it. Also, my computer thinks it’s lunchtime. It’s 9 am.",
    goal: "Find out why it refuses the right password, and put it right.",
    computer: { name: "SKYLER-LT", user: "skyler.reid", clockOff: -190 },
    clues: [
      {
        want: "‘It thinks it’s lunchtime’ is the clue. Where does this computer get its time from?",
        hint: "The Windows time command is w32tm. Then /query and /status",
        example: "w32tm /query /status",
        done: /^w32tm \/(query \/status|stripchart)/,
      },
      {
        want: "It’s trusting its own clock. Make it copy the network’s.",
        hint: "w32tm, then a slash and ‘resync’, short for synchronise again.",
        example: "w32tm /resync",
        done: (machine) => machine.clockOff === 0,
      },
    ],
    fixed: (machine) => machine.clockOff === 0,
    thanks: "I’m in. And it’s breakfast time again.",
    why: {
      question: "What does the time have to do with a password?",
      options: ["Nothing, it was a coincidence", "Sign-in passes only work for a few minutes, so both clocks have to agree"],
      right: 1,
      because: "On a Windows network, signing in gives you a pass stamped with the time. If the clocks are more than five minutes apart, it’s refused.",
    },
  },
  {
    id: "disk",
    person: "Rowan",
    title: "“Not enough space” on every save",
    says: "I can’t save anything. It says there’s no space, but I’ve only got documents on here! Please don’t touch my Designs folder.",
    goal: "Free up at least 20 GB, without touching Rowan’s work.",
    computer: {
      name: "ROWAN-PC",
      user: "rowan.ellis",
      freeKb: 95_400_000,
      files: [
        { path: "C:\\Designs\\Autumn-catalogue.psd", kb: 18_200_340, note: "Stop. That’s Rowan’s work, and Rowan asked you not to touch it. Look for something nobody made on purpose." },
        { path: "C:\\Designs\\Shop-front.psd", kb: 9_730_118, note: "Stop. That’s Rowan’s work, and Rowan asked you not to touch it. Look for something nobody made on purpose." },
        { path: "C:\\Logs\\scanner.log", kb: 67_108_864 },
        { path: "C:\\Logs\\updates.log", kb: 14_220 },
      ],
    },
    clues: [
      {
        want: "How much space is left, and which folders are there?",
        hint: "‘dir’, short for directory, then c:\\",
        example: "dir c:\\",
        done: /^dir( c:\\?)?$/,
      },
      {
        want: "One of those folders isn’t anybody’s work. Look inside it.",
        hint: "‘dir’ again, with the folder’s name: c:\\logs",
        example: "dir c:\\logs",
        done: /^dir c:\\logs\\?$/,
      },
      {
        want: "One log file is 67 GB. A log is a program’s diary, so it’s safe to lose. Delete it.",
        hint: "‘del’, then the whole path: c:\\logs\\ and the file’s name.",
        example: "del c:\\logs\\scanner.log",
        done: (machine) => freeKb(machine) > 20_000_000,
      },
    ],
    fixed: (machine) => freeKb(machine) > 20_000_000,
    thanks: "It saved! And my designs are safe. Thank you for actually listening.",
    why: {
      question: "The space is back. What would you do next?",
      options: ["Nothing, it’s fixed", "Find out why the scanner program writes such a huge log, or it’ll fill up again"],
      right: 1,
      because: "Deleting the file fixed today. If the scanner keeps logging the same error, Rowan will ring again in a month.",
    },
  },
  {
    id: "whose-fault",
    person: "Drew",
    title: "Is it us, or is it them?",
    says: "Nobody in Support can open Northside’s order site. They say it’s our internet. We say it’s them. Can you settle it?",
    goal: "Find out whose problem it is. Their site is orders.northside.example",
    computer: { name: "DREW-PC", user: "drew.santos" },
    clues: [
      {
        want: "Is our own network fine? Try something of ours, such as files.acmeco.example",
        hint: "‘ping’, then the name.",
        example: "ping files.acmeco.example",
        done: /^(ping|tracert) (-\w+ (\d+ )?)*(files|crm|mail|dc01|10\.10)/,
      },
      {
        want: "Is our internet fine? Try something outside that’s always there: 8.8.8.8, which belongs to Google.",
        hint: "‘ping’, then those four eights with full stops between them.",
        example: "ping 8.8.8.8",
        done: /^(ping|tracert) (-\w+ (\d+ )?)*(8\.8\.8\.8|www\.acmeco\.example)/,
      },
      {
        want: "Now follow the path to Northside, and see where it stops.",
        hint: "‘Trace route’, shortened to seven letters. Then orders.northside.example",
        example: "tracert orders.northside.example",
        done: /^tracert (-\w+ (\d+ )?)*orders\.northside\.example$/,
      },
    ],
    thanks: "I’ll send them that. They won’t like it, but they can’t argue with it.",
    why: {
      question: "So whose problem is it?",
      options: ["Ours. Our internet is down", "Northside’s. Everything works until it reaches them", "Drew’s computer"],
      right: 1,
      because: "Our network answered, the internet answered, and the path only dies at Northside’s end. Send them the tracert, because it’s evidence.",
    },
  },
];

const found = ({ done }: Clue, machine: Machine, typed: string[]) =>
  typeof done === "function" ? done(machine) : typed.some((text) => done.test(text));

/** The next thing worth finding out, or undefined when there's nothing left. */
export const nextClue = (situation: Situation, machine: Machine, typed: string[]) =>
  situation.clues.find((clue) => !found(clue, machine, typed));

export const isSolved = (situation: Situation, machine: Machine, typed: string[]) =>
  situation.fixed ? situation.fixed(machine) : !nextClue(situation, machine, typed);

/** `own` when you got there without seeing a command, `shown` when you looked. */
export type Practised = Record<string, "own" | "shown">;
