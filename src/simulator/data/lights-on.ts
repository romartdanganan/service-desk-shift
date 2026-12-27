// Lights on: each floor of the building is one fault, followed from start
// to finish in a terminal. What one command shows is the clue for the next.
// The commands and their output are the real Windows ones, shortened.

export type Light = {
  id: string;
  /** What you want to find out or do. */
  want: string;
  hint: string;
  example: string;
  accepts: RegExp;
  output: string;
  /** What that output tells you. */
  means: string;
  /** Answers that are nearly right, and what to say about them. */
  near?: [RegExp, string][];
};

export type Floor = { id: string; person: string; title: string; story: string; ending: string; lights: Light[] };

/** `own` when you got there yourself, `shown` when you looked at the answer. */
export type Lit = Record<string, "own" | "shown">;

const reply = (ip: string) => `Reply from ${ip}: bytes=32 time=2ms TTL=126\n`.repeat(4).trimEnd();

export const FLOORS: Floor[] = [
  {
    id: "files",
    person: "Robin",
    title: "The shared files won’t open",
    story: "Robin stayed late to finish a report. The internet works, but the shared files won’t open.",
    ending: "The files open. Robin’s computer had remembered where the server used to be.",
    lights: [
      {
        id: "files-1",
        want: "First, make sure you’re on the right computer. Ask it for its name.",
        hint: "In networking, a computer is called a host. The command is that word and ‘name’, joined together.",
        example: "hostname",
        accepts: /^hostname$/,
        output: "ROBIN-LT",
        means: "This is Robin’s laptop.",
        near: [[/^whoami$/, "That says who is signed in. You want the name of the computer."]],
      },
      {
        id: "files-2",
        want: "Does the laptop have an address on the office network?",
        hint: "It’s short for ‘IP configuration’, with no space.",
        example: "ipconfig",
        accepts: /^ipconfig( ?\/all)?$/,
        output:
          "Wireless LAN adapter Wi-Fi:\n\n   IPv4 Address. . . . . . : 10.10.6.21\n   Subnet Mask . . . . . . : 255.255.255.0\n   Default Gateway . . . . : 10.10.6.1",
        means: "Yes. The default gateway is the way out to everything else, so remember that number.",
      },
      {
        id: "files-3",
        want: "Can the laptop reach the default gateway?",
        hint: "Send it four small messages with ‘ping’, then a space, then the gateway’s number from above.",
        example: "ping 10.10.6.1",
        accepts: /^ping (-\w+ (\d+ )?)*10\.10\.6\.1$/,
        output: `Pinging 10.10.6.1 with 32 bytes of data:\n${reply("10.10.6.1")}`,
        means: "Four replies. The laptop and the Wi-Fi are fine.",
        near: [
          [/^ping$/, "Right command. Now say what to ping: the default gateway’s number."],
          [/^ping 10\.10\.6\.21$/, "That’s the laptop’s own address. The gateway is the last line."],
        ],
      },
      {
        id: "files-4",
        want: "Now try the file server itself. It’s called files.acmeco.example",
        hint: "The same command as before, with the server’s name in place of the number.",
        example: "ping files.acmeco.example",
        accepts: /^ping (-\w+ (\d+ )?)*files\.acmeco\.example$/,
        output:
          "Pinging files.acmeco.example [10.10.9.99] with 32 bytes of data:\n" +
          "Request timed out.\n".repeat(4).trimEnd(),
        means: "No answer. Look at where it went, though: 10.10.9.99. Is that really the file server?",
        near: [[/^ping files$/, "Use its full name: files.acmeco.example"]],
      },
      {
        id: "files-5",
        want: "Ask the network’s address book (DNS) where the file server really is.",
        hint: "It means ‘name server look up’: ns, then lookup, joined together. Then the server’s name.",
        example: "nslookup files.acmeco.example",
        accepts: /^nslookup files\.acmeco\.example$/,
        output:
          "Server:   dc01.acmeco.example\nAddress:  10.10.4.5\n\nName:     files.acmeco.example\nAddress:  10.10.4.12",
        means: "It lives at 10.10.4.12. The laptop is going to an old address it remembered.",
        near: [[/^nslookup( files)?$/, "Right command. Put the server’s full name after it."]],
      },
      {
        id: "files-6",
        want: "Make the laptop forget the old address.",
        hint: "Start with the command that showed the laptop’s address. Then a slash, and ‘flush’ joined to ‘dns’.",
        example: "ipconfig /flushdns",
        accepts: /^ipconfig ?\/flushdns$/,
        output: "Successfully flushed the DNS Resolver Cache.",
        means: "Next time, the laptop has to ask for the address again, and gets the right one.",
        near: [
          [/^ipconfig$/, "Right start. It needs a slash and an instruction after it."],
          [/^ipconfig ?\/(renew|release)$/, "That changes the laptop’s own address. You want to clear the ones it remembers."],
          [/flush/, "Nearly. It’s ipconfig, then a slash, with flush and dns joined together."],
        ],
      },
    ],
  },
  {
    id: "network",
    person: "Avery",
    title: "A laptop with no network at all",
    story: "Avery is back from two weeks away. The Wi-Fi says it’s connected, but nothing loads.",
    ending: "Avery is online, and the team drive is back.",
    lights: [
      {
        id: "network-1",
        want: "Start with the laptop’s own address.",
        hint: "‘IP configuration’, shortened, with no space.",
        example: "ipconfig",
        accepts: /^ipconfig$/,
        output:
          "Wireless LAN adapter Wi-Fi:\n\n   Autoconfiguration IPv4 Address. . : 169.254.18.73\n   Subnet Mask . . . . . . . . . . . : 255.255.0.0\n   Default Gateway . . . . . . . . . :",
        means: "An address that starts with 169.254 is one the laptop made up, because nobody gave it a real one.",
        near: [[/^ipconfig ?\/all$/, "That works, but it’s a lot to read. Try the short version first."]],
      },
      {
        id: "network-2",
        want: "See everything about the connection, to check it’s meant to be given an address (DHCP).",
        hint: "The same command, then a slash and the word for ‘everything’.",
        example: "ipconfig /all",
        accepts: /^ipconfig ?\/all$/,
        output:
          "Wireless LAN adapter Wi-Fi:\n\n   Physical Address. . . . . . . . . : 3C-52-82-1A-90-7E\n   DHCP Enabled. . . . . . . . . . . : Yes\n   Autoconfiguration Enabled . . . . : Yes\n   Autoconfiguration IPv4 Address. . : 169.254.18.73",
        means: "DHCP is on, so the network should hand it an address. It just needs to ask again.",
        near: [[/^ipconfig$/, "Right command. Add a slash and ‘all’ to see everything."]],
      },
      {
        id: "network-3",
        want: "Give up the address it has now.",
        hint: "The same command, then a slash and a word for ‘let go’.",
        example: "ipconfig /release",
        accepts: /^ipconfig ?\/release$/,
        output: "Wireless LAN adapter Wi-Fi:\n\n   Default Gateway . . . . . . . . . :",
        means: "The laptop has let go. Nothing is there now, and that’s what you want.",
        near: [[/^ipconfig ?\/renew$/, "That comes next. Let go of the old one first."]],
      },
      {
        id: "network-4",
        want: "Ask the network for a new address.",
        hint: "The same command, then a slash. You do this to a library book.",
        example: "ipconfig /renew",
        accepts: /^ipconfig ?\/renew$/,
        output:
          "Wireless LAN adapter Wi-Fi:\n\n   IPv4 Address. . . . . . : 10.10.7.34\n   Subnet Mask . . . . . . : 255.255.255.0\n   Default Gateway . . . . : 10.10.7.1",
        means: "A real office address, and a gateway. Avery is on the network.",
        near: [[/^ipconfig ?\/release$/, "You’ve done that part. Now ask for a new one."]],
      },
      {
        id: "network-5",
        want: "Check each stop on the way to crm.acmeco.example",
        hint: "‘Trace route’, shortened to seven letters. Then the server’s name.",
        example: "tracert crm.acmeco.example",
        accepts: /^tracert (-\w+ (\d+ )?)*crm\.acmeco\.example$/,
        output:
          "Tracing route to crm.acmeco.example [10.10.4.20]\nover a maximum of 30 hops:\n\n  1     1 ms     1 ms     1 ms  10.10.7.1\n  2     2 ms     2 ms     1 ms  10.10.0.1\n  3     2 ms     2 ms     2 ms  crm.acmeco.example [10.10.4.20]\n\nTrace complete.",
        means: "Three stops and it arrives. If something in between were broken, you’d see where it ends.",
        near: [
          [/^tracert$/, "Right command. Put the server’s name after it."],
          [/^trace ?route/, "That’s the Linux and Mac name. Windows shortens it to tracert."],
          [/^ping /, "Ping says whether it arrives. You want to see every stop on the way."],
        ],
      },
      {
        id: "network-6",
        want: "Is the team drive connected again? List the network drives.",
        hint: "Two short words. The first is ‘net’, and the second is what you do with a drive.",
        example: "net use",
        accepts: /^net use$/,
        output:
          "Status       Local     Remote                    Network\n-----------------------------------------------------------\nOK           T:        \\\\files\\Team              Microsoft Windows Network\nThe command completed successfully.",
        means: "Drive T: is OK. Avery can get on with the day.",
        near: [[/^net$/, "Right start. ‘net’ needs another word after it."]],
      },
    ],
  },
  {
    id: "slow",
    person: "Kit",
    title: "A slow computer and a missing printer",
    story: "Kit’s computer is crawling, and the new floor printer never showed up. Everyone else has it.",
    ending: "Kit’s computer restarts, quick again, with the new printer ready.",
    lights: [
      {
        id: "slow-1",
        want: "When was this computer last restarted? Ask for all the system’s information.",
        hint: "‘System’ and ‘info’, joined together.",
        example: "systeminfo",
        accepts: /^systeminfo$/,
        output:
          "Host Name:                 KIT-PC\nOS Name:                   Microsoft Windows 11 Pro\nSystem Boot Time:          41 days ago\nTotal Physical Memory:     8,192 MB\nAvailable Physical Memory: 212 MB",
        means: "41 days without a restart, and almost no memory left. (Windows shows the date; we did the sum.)",
        near: [[/^system info$/, "Nearly. Take out the space."]],
      },
      {
        id: "slow-2",
        want: "What’s using all that memory? List what’s running.",
        hint: "Windows calls each running program a task. The command is that word and ‘list’, joined.",
        example: "tasklist",
        accepts: /^tasklist$/,
        output:
          "Image Name                     PID  Mem Usage\n========================= ======== ============\nexplorer.exe                  4120    148,220 K\nOUTLOOK.EXE                   6904    310,664 K\nEXCEL.EXE                     8812  5,904,112 K",
        means: "Excel is using nearly six gigabytes. Kit says it froze an hour ago, and the work is saved.",
        near: [[/^task list$/, "Nearly. Take out the space."]],
      },
      {
        id: "slow-3",
        want: "Close Excel, even though it’s frozen.",
        hint: "‘task’ and ‘kill’, joined. Then /im for the program’s name, excel.exe, and /f to force it.",
        example: "taskkill /im excel.exe /f",
        accepts: /^taskkill (\/f \/im excel\.exe|\/im excel\.exe \/f|\/f \/pid 8812|\/pid 8812 \/f)$/,
        output: 'SUCCESS: The process "EXCEL.EXE" with PID 8812 has been terminated.',
        means: "Closed. Forcing loses anything unsaved, so always ask the person first.",
        near: [
          [/^taskkill \/(im excel\.exe|pid 8812)$/, "That asks politely, and a frozen program won’t answer. Add /f to force it."],
          [/^taskkill.*excel(?!\.exe)/, "Use the program’s full name, excel.exe"],
          [/^taskkill/, "Right command. It needs /im excel.exe to say which program, and /f to force it."],
        ],
      },
      {
        id: "slow-4",
        want: "Now the printer. Which of IT’s settings (Group Policy) has this computer picked up?",
        hint: "‘gp’ for Group Policy, joined to ‘result’. Then /r for a short report.",
        example: "gpresult /r",
        accepts: /^gpresult \/r$/,
        output:
          "Last time Group Policy was applied: 41 days ago\n\nApplied Group Policy Objects\n-----------------------------\n    Default Domain Policy\n    Staff Laptops",
        means: "The new ‘Floor 3 Printer’ setting isn’t there. This computer hasn’t checked for weeks.",
        near: [
          [/^gpresult$/, "Right command. Add /r for the short report."],
          [/^gpupdate/, "That gets new settings. First, look at which ones it already has."],
        ],
      },
      {
        id: "slow-5",
        want: "Make it fetch all of IT’s settings now.",
        hint: "‘gp’ again, joined to ‘update’. Then a slash and ‘force’, to fetch everything.",
        example: "gpupdate /force",
        accepts: /^gpupdate ?\/force$/,
        output:
          "Updating policy...\n\nComputer Policy update has completed successfully.\nUser Policy update has completed successfully.",
        means: "It has the printer setting now.",
        near: [[/^gpupdate$/, "That only fetches what changed. Add /force to fetch everything."]],
      },
      {
        id: "slow-6",
        want: "It still needs that restart. Do it in 60 seconds, so Kit has time to save.",
        hint: "‘shutdown’, then /r for restart, then /t and the number of seconds.",
        example: "shutdown /r /t 60",
        accepts: /^shutdown (\/r \/t 60|\/t 60 \/r)$/,
        output: "Windows will shut down in 1 minute.",
        means: "Kit gets a warning on screen first. To call it off, you’d type shutdown /a",
        near: [
          [/^shutdown.*\/s/, "Careful. /s turns it off and leaves it off. You want /r, for restart."],
          [/^shutdown \/r( \/t( \d+)?)?$/, "Nearly. Add /t 60 so Kit has a minute."],
          [/^restart/, "Windows calls it shutdown, even for a restart. Add /r to bring it back."],
          [/^shutdown/, "Right command. Add /r for restart, and /t 60 to wait a minute."],
        ],
      },
    ],
  },
];

export const LIGHTS = FLOORS.flatMap((floor) => floor.lights);
