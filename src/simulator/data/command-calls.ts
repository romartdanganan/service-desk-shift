import type { Command, Panel, Person, Ticket, TicketState } from "../types";

// Practice calls where the answer is in the terminal of someone else's
// computer. They follow the same shape, so only the differences are here.

const person = (name: string, job: string, department: string, staffNumber: string): Person => ({
  name,
  job,
  department,
  staffNumber,
  email: `${name.toLowerCase().replace(" ", ".")}@mail.example`,
  password: "Changed 3 weeks ago",
  groups: ["All staff", department],
});

const computer = (name: string, subtitle: string, user: string, commands: Command[]): Panel => ({
  name,
  subtitle,
  computer: name,
  prompt: `C:\\Users\\${user}>`,
  commands,
  tabs: [{ title: "Terminal", terminal: true }],
});

const SHARED = { role: "calls", channel: "PHONE", priority: 3, impact: 0, urgency: 2, openedAt: 540 } as const;
const ANSWER = { title: "Answer the phone", how: "Press Answer.", tool: "phone", doneWhen: "met" } as const;
const CLOSE = { title: "Close the ticket", tool: "tickets", doneWhen: "done" } as const;
const CONNECT = {
  text: "Can I connect to your computer and look?",
  matches: /connect|remote|look at|can i/i,
  answer: "Yes, go ahead.",
};

const QUEUE = "C:\\Windows\\System32\\spool\\PRINTERS";
const badges = "I’ve sent the same thing to the printer six times and nothing comes out. There’s no error. I’ve got visitors at ten and no badges!";
const boat = "It won’t take my password. I know it’s right, because it works on my phone. I’ve been on a boat for three weeks, so maybe I’m cursed.";
const report = "Word has frozen and I can’t click anything. My report is in there! It’s due at noon. Please don’t make me lose it.";

export const COMMAND_CALLS: Ticket[] = [
  {
    ...SHARED,
    id: "CALL-22",
    level: "INTERMEDIATE",
    reporter: "zara",
    title: "One person can’t print, and nobody else has trouble",
    about: "my printing",
    words: badges,
    opening: badges,
    people: { zara: person("Zara Whitfield", "Office manager", "Operations", "27903") },
    facts: {
      c22only: "Only Zara can’t print. The printer works for everyone else.",
      c22stop: "The print spooler on Zara’s computer has stopped.",
      c22job: "A damaged print job is stuck in Zara’s queue.",
    },
    lines: [
      {
        text: "Can other people print to it?",
        matches: /other|else|anyone|everyone|same printer/i,
        answer: "Yes, Shay just picked something up from it.",
        fact: "c22only",
      },
      CONNECT,
      {
        text: "Can you try printing a badge now?",
        matches: /try|now|print|test/i,
        answer: "It’s coming out. It’s actually coming out! Badges saved.",
        after: "fixed",
        flag: "tested",
      },
      {
        text: "Turn the printer off and on again.",
        matches: /turn|off and on|restart/i,
        answer: "Everyone else is using it. Do you want me to stop all of them?",
        lesson: "It works for everyone else, so the printer isn’t the problem. Restarting it would have stopped people who were fine.",
      },
    ],
    remote: [
      computer("Zara’s computer", "ZARA-PC", "zara", [
        {
          example: "sc query spooler",
          description: "Is the printing service running?",
          matches: /^sc query spooler$/,
          output: (t: TicketState) =>
            `SERVICE_NAME: spooler\n        TYPE               : 110  WIN32_OWN_PROCESS\n        STATE              : ${t.flags.fixed ? "4  RUNNING" : "1  STOPPED"}`,
          explanation: (t: TicketState) =>
            t.flags.fixed ? "It’s running again." : "Stopped. The spooler is the queue between a computer and its printers.",
          fact: "c22stop",
        },
        {
          example: `dir ${QUEUE}`,
          description: "What’s waiting to print?",
          matches: /^dir c:\\windows\\system32\\spool\\printers\\?$/,
          output: (t: TicketState) =>
            ` Directory of ${QUEUE}\n\n` +
            (t.flags.cleared ? "File Not Found" : "12/27  8:41 am     1,204,224  00017.SHD\n12/27  8:41 am             0  00017.SPL"),
          explanation: (t: TicketState) =>
            t.flags.cleared
              ? "Nothing is waiting."
              : "One job, and half of it is empty. A damaged job like this can stop the spooler every time it starts.",
          fact: "c22job",
        },
        {
          example: `del /q ${QUEUE}\\*`,
          description: "Clear the stuck job",
          matches: /^del (\/q )?c:\\windows\\system32\\spool\\printers\\(\*(\.\*)?|00017\.\*)$/,
          output: "",
          action: {
            label: "Clear the queue",
            requires: [{ condition: "pin:c22job", message: "Look at what’s waiting before you delete it, and pin what you find." }],
            flag: "cleared",
            reply: "The stuck job is gone. Windows says nothing when a delete works.",
            log: "Cleared a damaged print job.",
          },
        },
        {
          example: "net start spooler",
          description: "Start printing again",
          matches: /^net start (spooler|print spooler)$/,
          output: (t: TicketState) =>
            `The Print Spooler service is starting.\nThe Print Spooler service ${t.flags.cleared ? "was started successfully" : "could not be started"}.`,
          action: {
            label: "Start the spooler",
            requires: [{ condition: "cleared", message: "It stopped again straight away. Something in the queue is stopping it, so look there." }],
            flag: "fixed",
            reply: "Running, and it’s staying up.",
            log: "Started the print spooler.",
          },
        },
      ]),
    ],
    steps: [
      ANSWER,
      {
        title: "Is it the printer, or just Zara?",
        why: "If it works for others, you can leave the printer alone and look at one computer.",
        how: "Ask if other people can print. Pin the answer.",
        tool: "phone",
        doneWhen: "pin:c22only",
      },
      {
        title: "Check the printing service",
        why: "Windows has a service called the spooler, which queues what you print. When it stops, everything waits and nobody sees an error.",
        how: "Open Remote access, connect to Zara’s computer, and type sc query spooler. Pin the result.",
        tool: "remote",
        doneWhen: "pin:c22stop",
      },
      {
        title: "See what’s stuck",
        why: "Something made it stop. Start it without looking, and it may stop again.",
        how: `Type dir ${QUEUE} and pin what’s there.`,
        tool: "remote",
        doneWhen: "pin:c22job",
      },
      { title: "Clear it", how: `Type del /q ${QUEUE}\\*`, tool: "remote", doneWhen: "cleared" },
      { title: "Start printing again", how: "Type net start spooler", tool: "remote", doneWhen: "fixed" },
      { title: "Ask Zara to try", how: "In Phone and chat.", tool: "phone", doneWhen: "tested" },
      { ...CLOSE, how: "In Tickets, press Resolve and choose what to tell Zara." },
    ],
    closings: [
      { text: "The spooler had crashed on a corrupt SPL file. Cleared and restarted.", reply: "I’ll take your word for it." },
      {
        text: "One print job got damaged and was blocking everything behind it. I’ve cleared it, so please print the badges again. The printer was fine all along.",
        reply: "Perfect. I’ll send them now.",
        best: true,
      },
      { text: "Please don’t press print six times.", reply: "I was a bit desperate." },
    ],
    cause: "A damaged print job kept stopping the print spooler on Zara’s computer.",
    advice: "‘Does it work for anyone else?’ is one of the quickest questions in IT. It told you which end to look at.",
    realTools: "These are the real commands and the real folder. You need administrator rights to use them.",
    writingPrompt: "Tell Zara what was stuck, and that anything already sent needs printing again.",
  },
  {
    ...SHARED,
    id: "CALL-23",
    level: "ADVANCED",
    reporter: "otis",
    title: "The right password is refused",
    about: "signing in",
    words: boat,
    opening: boat,
    people: { otis: person("Otis Fairweather", "Field engineer", "Operations", "27866") },
    facts: {
      c23phone: "Otis’s password works on their phone, so the password is right.",
      c23clock: "Otis’s laptop isn’t taking its time from the network.",
      c23gap: "The laptop’s clock is about 23 minutes behind.",
    },
    lines: [
      {
        text: "Does the password work anywhere else?",
        matches: /anywhere|phone|else|other/i,
        answer: "Yes! Email on my phone took it straight away. It’s only the laptop.",
        fact: "c23phone",
      },
      {
        text: "What time does your laptop say?",
        matches: /time|clock/i,
        answer: "Ten to nine. Oh. My watch says thirteen past.",
      },
      CONNECT,
      {
        text: "Can you try signing in now?",
        matches: /try|now|sign|test/i,
        answer: "Straight in. What did you do?!",
        after: "fixed",
        flag: "tested",
      },
      {
        text: "I’ll just reset your password.",
        matches: /reset/i,
        answer: "But it works on my phone. Now I’ll have to change it there too?",
        lesson: "You offered to reset a password that was working. It wouldn’t have helped, and the phone would have stopped too.",
      },
    ],
    remote: [
      computer("Otis’s laptop", "OTIS-LT07", "otis", [
        {
          example: "w32tm /query /status",
          description: "Where does this computer get its time?",
          matches: /^w32tm \/query \/status$/,
          output: (t: TicketState) =>
            t.flags.fixed
              ? "Leap Indicator: 0(no warning)\nStratum: 3\nSource: dc01.acmeco.example"
              : "Leap Indicator: 3(not synchronized)\nStratum: 0 (unspecified)\nSource: Local CMOS Clock",
          explanation: (t: TicketState) =>
            t.flags.fixed
              ? "It takes its time from the network now."
              : "‘Not synchronized’. It’s trusting its own clock, not the network’s.",
          fact: "c23clock",
        },
        {
          example: "w32tm /stripchart /computer:dc01 /samples:1",
          description: "How far out is it?",
          matches: /^w32tm \/stripchart \/computer:dc01(\.acmeco\.example)?( \/samples:\d+)?$/,
          output: (t: TicketState) =>
            `Tracking dc01 [10.10.4.5:123].\n${t.flags.fixed ? "09:14:04, +00.0010233s" : "08:50:10, +1374.1183021s"}`,
          explanation: (t: TicketState) =>
            t.flags.fixed ? "The two clocks agree." : "1,374 seconds is about 23 minutes. More than 5 minutes, and sign-ins are refused.",
          fact: "c23gap",
        },
        {
          example: "w32tm /resync",
          description: "Copy the network’s time",
          matches: /^w32tm \/resync( \/force)?$/,
          output: "Sending resync command to local computer\nThe command completed successfully.",
          action: {
            label: "Set the clock",
            requires: [{ condition: "pin:c23clock", message: "Check where it gets its time first, so you know that’s the cause. Pin the answer." }],
            flag: "fixed",
            reply: "The laptop’s clock matches the network’s.",
            log: "Set the laptop’s clock from the network. It was 23 minutes behind.",
          },
        },
      ]),
    ],
    steps: [
      ANSWER,
      {
        title: "Is it really the password?",
        why: "If it works somewhere else, the password is fine, and something about this laptop isn’t.",
        how: "Ask if it works anywhere else. Pin the answer.",
        tool: "phone",
        doneWhen: "pin:c23phone",
      },
      {
        title: "Check the laptop’s clock",
        why: "Signing in on a Windows network gives you a pass stamped with the time. If the clocks are more than five minutes apart, it’s refused.",
        how: "Open Remote access, connect to Otis’s laptop, and type w32tm /query /status. Pin the result.",
        tool: "remote",
        doneWhen: "pin:c23clock",
      },
      {
        title: "How far out is it?",
        how: "Type w32tm /stripchart /computer:dc01 /samples:1 and pin the result.",
        tool: "remote",
        doneWhen: "pin:c23gap",
      },
      { title: "Put the clock right", how: "Type w32tm /resync", tool: "remote", doneWhen: "fixed" },
      { title: "Ask Otis to sign in", how: "In Phone and chat.", tool: "phone", doneWhen: "tested" },
      { ...CLOSE, how: "In Tickets, press Resolve and choose what to tell Otis." },
    ],
    closings: [
      { text: "Kerberos skew. Resynced NTP.", reply: "Is that contagious?" },
      {
        text: "Your password was right. After three weeks away your laptop’s clock was 23 minutes slow, and our network turns away a computer with the wrong time. It’s set now.",
        reply: "So I’m not cursed. Good to know.",
        best: true,
      },
      { text: "You need to turn your laptop on more often.", reply: "I was on a boat." },
    ],
    cause: "The laptop had been off for three weeks and its clock was 23 minutes slow, so sign-ins were refused.",
    advice: "When a password works in one place and not another, stop looking at the password.",
    realTools: "Five minutes is the normal limit on a Windows network. The sign-in system behind it is called Kerberos.",
    writingPrompt: "Tell Otis the password was right all along, and why the clock matters.",
  },
  {
    ...SHARED,
    id: "CALL-24",
    level: "BEGINNER",
    reporter: "bea",
    title: "Word has frozen, with a report inside",
    about: "my frozen report",
    words: report,
    opening: report,
    people: { bea: person("Bea Lockhart", "Policy writer", "HR", "40771") },
    facts: {
      c24saved: "Bea last saved about ten minutes ago.",
      c24mem: "Word is using about six gigabytes of memory.",
    },
    lines: [
      {
        text: "When did you last save it?",
        matches: /save|saved|last/i,
        answer: "About ten minutes ago, I think. I’ve only fixed some spelling since.",
        fact: "c24saved",
      },
      CONNECT,
      {
        text: "I need to force Word to close, and you might lose the last ten minutes. Is that OK?",
        matches: /ok|lose|force|close|alright/i,
        answer: "Ten minutes of spelling? Yes. Do it.",
        after: "pin:c24saved",
        flag: "agreed",
      },
      {
        text: "Can you open Word again and check your report?",
        matches: /open|again|check|now/i,
        answer: "It offered me a recovered copy, and it’s all there. Even the spelling!",
        after: "fixed",
        flag: "tested",
      },
      {
        text: "Just hold the power button down.",
        matches: /power|button|hold/i,
        answer: "With my report open? Are you sure?",
        lesson: "Holding the power button stops everything at once, and can damage open files. Close the one program that’s stuck.",
      },
    ],
    remote: [
      computer("Bea’s computer", "BEA-PC", "bea", [
        {
          example: "tasklist",
          description: "What’s running, and how big is it?",
          matches: /^tasklist$/,
          output: (t: TicketState) =>
            "Image Name                     PID     Mem Usage\n========================= ======== =============\nexplorer.exe                  4120     148,220 K\nOUTLOOK.EXE                   6904     310,664 K" +
            (t.flags.fixed ? "" : "\nWINWORD.EXE                   9316   6,020,448 K"),
          explanation: (t: TicketState) =>
            t.flags.fixed ? "Word is gone from the list." : "Word (WINWORD) is using about six gigabytes. A few hundred megabytes is normal.",
          fact: "c24mem",
        },
        {
          example: "taskkill /im winword.exe /f",
          description: "Force Word to close",
          matches: /^taskkill (\/f \/im winword\.exe|\/im winword\.exe \/f|\/f \/pid 9316|\/pid 9316 \/f)$/,
          output: (t: TicketState) =>
            t.flags.agreed && t.pins.includes("c24mem")
              ? 'SUCCESS: The process "WINWORD.EXE" with PID 9316 has been terminated.'
              : "",
          action: {
            label: "Close Word",
            requires: [
              { condition: "pin:c24mem", message: "Make sure it’s Word first. Run tasklist, and pin it." },
              {
                condition: "agreed",
                message: "Bea hasn’t said yes yet. This could lose work, so ask first.",
                lesson: "You tried to close someone’s work without asking. Find out what’s saved first.",
              },
            ],
            flag: "fixed",
            reply: "Word has closed. When it opens again it should offer the copy it kept.",
            log: "Closed Word, which had frozen. Bea agreed first.",
          },
        },
      ]),
    ],
    steps: [
      ANSWER,
      {
        title: "What would be lost?",
        why: "Forcing a program to close throws away anything that isn’t saved.",
        how: "Ask when Bea last saved. Pin the answer.",
        tool: "phone",
        doneWhen: "pin:c24saved",
      },
      {
        title: "See what’s frozen",
        how: "Open Remote access, connect to Bea’s computer, and type tasklist. Pin the result.",
        tool: "remote",
        doneWhen: "pin:c24mem",
      },
      {
        title: "Ask before you close it",
        why: "It’s Bea’s work, so it’s Bea’s choice.",
        how: "In Phone and chat, say what might be lost and ask if that’s OK.",
        tool: "phone",
        doneWhen: "agreed",
      },
      {
        title: "Force Word to close",
        why: "/im means ‘image name’, which is the program’s file name. /f means force.",
        how: "In the same terminal, type taskkill /im winword.exe /f",
        tool: "remote",
        doneWhen: "fixed",
      },
      { title: "Ask Bea to check the report", how: "In Phone and chat.", tool: "phone", doneWhen: "tested" },
      { ...CLOSE, how: "In Tickets, press Resolve and choose what to tell Bea." },
    ],
    closings: [
      { text: "Killed the process. All good.", reply: "You killed my report?!" },
      {
        text: "Word had frozen, so I closed only that and left everything else open. It keeps its own copy every few minutes, which is how your report came back.",
        reply: "You’ve saved my day. And my report.",
        best: true,
      },
      { text: "Save more often next time.", reply: "I did save…" },
    ],
    cause: "Word froze and used up the computer’s memory.",
    advice: "Find out what could be lost before you force anything. Asking takes ten seconds.",
    realTools: "Task Manager does the same job with a mouse. The command still works when the screen is too slow to use.",
    writingPrompt: "Tell Bea what you closed, and why the report came back.",
  },
];
