import type { AccountState, DirectoryTask, Person, State } from "../types";

// The shared IT inbox. Some emails ask for real work in Directory, some
// are only news, and some are scams. The buttons are the same on all of
// them, because in real life nothing tells you which is which.

export type Mail = {
  id: string;
  from: string;
  address: string;
  subject: string;
  body: string[];
  /** What the link says, and where it really goes. */
  link?: [says: string, goesTo: string];
  attachment?: string;
  scam?: boolean;
  /** The signs to look for, or why it's safe. Shown once you've decided. */
  why: string[];
  /** Work it asks for. A scam's is a trap: doing it is what they want. */
  task?: Omit<DirectoryTask, "flag" | "log"> & {
    todo: string[];
    thanks?: string;
    /** What stays true in Directory once it's done, on later calls and visits. */
    leaves?: {
      accounts?: Record<string, AccountState>;
      groups?: Record<string, string[]>;
      people?: Record<string, Person>;
    };
  };
};

const inGroups = (state: State, id: string, ...names: string[]) =>
  names.every((name) => state.groups[id]?.includes(name));

export const MAIL: Mail[] = [
  {
    id: "welcome",
    from: "Morgan Diaz",
    address: "morgan.diaz@acmeco.example",
    subject: "Welcome to the shared inbox",
    body: [
      "Hi, this is where people write when they don’t ring. Look at each email and decide: is it genuine, or is it a scam?",
      "Open the sender’s details before you believe a name. If it’s genuine and asks for something, you’ll usually do it in Directory.",
      "You can start with this one. It’s genuine, I promise.",
    ],
    why: ["It came from acmeco.example, our real address.", "It doesn’t ask for a password, money or a hurry."],
  },
  {
    id: "storage",
    from: "Mailbox Support",
    address: "support@acmeco-mailbox.example",
    subject: "FINAL NOTICE: your mailbox will be deleted today",
    body: [
      "Dear user, your mailbox is 98% full and will be deleted at 5:00 pm.",
      "Sign in with your work password now to keep your messages.",
    ],
    link: ["https://mail.acmeco.example/keep", "http://acmeco.keep-my-mail.example/login"],
    scam: true,
    why: [
      "acmeco-mailbox.example isn’t us. Our address is acmeco.example.",
      "The link says one place and goes to another.",
      "It rushes you, threatens you, and wants your password.",
    ],
  },
  {
    id: "unlock",
    from: "Alex Rivera",
    address: "alex.rivera@acmeco.example",
    subject: "Imani can’t sign in",
    body: [
      "Hi team, Imani Brooks on my shop floor typed her password wrong too many times and it’s locked her out.",
      "She’s standing next to me and knows the right one now. Could you unlock her? She opens the shop tomorrow.",
    ],
    why: [
      "It came from Alex’s real address, and Directory says Alex is Imani’s manager.",
      "It asks you to unlock the account, not to change the password or send it anywhere.",
    ],
    task: {
      person: "imani",
      does: ["unlock"],
      todo: ["In Directory, open Imani Brooks.", "Press ‘Unlock account’."],
      done: (state) => state.accounts.imani?.locked === false,
      thanks: "She’s in. Thanks for being so quick!",
      leaves: { accounts: { imani: { locked: false } } },
    },
  },
  {
    id: "maintenance",
    from: "Casey Kim",
    address: "casey.kim@acmeco.example",
    subject: "Planned work: email storage, tonight 10 pm",
    body: [
      "Hi all, email will be unavailable for about 20 minutes tonight from 10:00 pm while we add storage.",
      "Nothing for you to do. If anyone rings about it after 10:30 pm, call me.",
    ],
    why: ["It’s from Casey’s real address.", "You can check it: the same work is listed in Monitoring, under Planned work."],
  },
  {
    id: "giftcards",
    from: "Morgan Diaz",
    address: "morgan.diaz.manager@freemail.example",
    subject: "Quick favour",
    body: [
      "Are you at your desk? I’m stuck in a meeting and can’t talk.",
      "I need five $100 gift cards for a client today. Buy them, scratch off the backs, and send me photos of the codes. I’ll pay you back tonight.",
      "Please keep this between us, it’s a surprise.",
    ],
    scam: true,
    why: [
      "The name says Morgan, but the address is a free email account.",
      "Gift card codes are like cash. Once they’re sent, nobody can get them back.",
      "‘Can’t talk’ and ‘keep this between us’ are there to stop you checking.",
    ],
  },
  {
    id: "leaver",
    from: "Harper Nguyen",
    address: "harper.nguyen@acmeco.example",
    subject: "Leaver: Tao Mercer, last day today",
    body: [
      "Hi, Tao Mercer finished with us at noon today.",
      "Please switch off Tao’s account. Don’t delete it, because Tao’s manager still needs some files.",
    ],
    why: [
      "It’s from HR’s real address, and telling IT about leavers is HR’s job.",
      "Disabling can be undone. Deleting can’t, so nobody sensible asks for that on day one.",
    ],
    task: {
      person: "tao",
      does: ["disable"],
      todo: ["In Directory, open Tao Mercer.", "Press ‘Disable account’."],
      done: (state) => state.accounts.tao?.disabled === true,
      thanks: "Thank you. I’ll let Tao’s manager know the files are safe.",
      leaves: { accounts: { tao: { disabled: true } } },
    },
  },
  {
    id: "invoice",
    from: "Accounts Team",
    address: "billing@printer-supplies.example",
    subject: "Overdue invoice 4471",
    body: ["Your payment is 30 days late. The invoice is attached. Open it today to avoid extra charges."],
    attachment: "Invoice_4471.pdf.exe",
    scam: true,
    why: [
      "The file ends in .exe, so it’s a program pretending to be a PDF.",
      "You don’t pay invoices, so why would it come to IT?",
      "It rushes you, and doesn’t say what was bought.",
    ],
  },
  {
    id: "delivery",
    from: "Northside Couriers",
    address: "bookings@northside-couriers.example",
    subject: "Your booking for Thursday: 4 monitors",
    body: [
      "Hello, we’ll deliver 4 monitors to reception on Thursday between 9 am and noon, as booked by Sam Patel.",
      "Someone will need to sign for them. If the time doesn’t suit, ring the number on your booking form.",
    ],
    why: [
      "It comes from outside, but that alone doesn’t make it a scam.",
      "It names who booked it, so you can ask Sam. There’s no link, no file, and nothing to hand over.",
    ],
  },
  {
    id: "starter",
    from: "Jamie Chen",
    address: "jamie.chen@acmeco.example",
    subject: "New starter on Monday: Marlo Finch",
    body: [
      "Hi, Marlo Finch joins my team on Monday as a sales assistant.",
      "Could you set up an account? Marlo will need the Sales folder and the CRM. Nothing else for now, thanks.",
    ],
    why: [
      "It’s from Jamie’s real address, and Jamie leads Sales.",
      "It says exactly what Marlo needs, so you don’t have to guess or copy someone else’s access.",
    ],
    task: {
      person: "marlo.finch",
      does: ["create", "group"],
      groups: ["Sales", "CRM users"],
      todo: [
        "In Directory, press ‘New user’ and add Marlo Finch, in Sales.",
        "Add Marlo to the groups Sales and CRM users.",
      ],
      done: (state) => inGroups(state, "marlo.finch", "Sales", "CRM users"),
      thanks: "Perfect. Marlo will be ready to go on day one.",
      leaves: {
        people: {
          "marlo.finch": {
            name: "Marlo Finch",
            job: "Sales assistant",
            department: "Sales",
            manager: "Jamie Chen",
            password: "Temporary. Must be changed at first sign-in",
            groups: ["All staff", "Sales", "CRM users"],
          },
        },
      },
    },
  },
  {
    id: "code",
    from: "Acmeco Security",
    address: "alerts@acmeco.example.sign-in-check.example",
    subject: "Unusual sign-in: confirm your code",
    body: [
      "We blocked a sign-in to your account from another country.",
      "To prove it’s you, reply with the six-digit code we just sent to your phone.",
    ],
    scam: true,
    why: [
      "Read the address from the right. The real owner is sign-in-check.example, and ‘acmeco.example’ is only decoration.",
      "The code is the last lock on your account. Someone has your password and needs it.",
      "Nobody genuine ever asks for a sign-in code.",
    ],
  },
  {
    id: "mover",
    from: "Jamie Chen",
    address: "jamie.chen@acmeco.example",
    subject: "Nico has moved to Sales",
    body: [
      "Hi, Nico Reyes moved from Support to Sales this week. Drew in Support knows and has agreed.",
      "Please give Nico the Sales folder, and take away the Support one.",
    ],
    why: [
      "It’s from Jamie’s real address, and it’s about Jamie’s own team.",
      "It asks you to take the old access away too. People who move and keep everything end up able to open far too much.",
    ],
    task: {
      person: "nico",
      does: ["group"],
      groups: ["Sales", "Support"],
      todo: ["In Directory, open Nico Reyes.", "Add Sales, and remove Support."],
      done: (state) => inGroups(state, "nico", "Sales") && !inGroups(state, "nico", "Support"),
      thanks: "Lovely, Nico can see everything. Thank you!",
      leaves: { groups: { nico: ["All staff", "Sales"] } },
    },
  },
  {
    id: "reset",
    from: "Harper Nguyen, HR",
    address: "harper.nguyen@acmeco-hr.example",
    subject: "Urgent: Morgan’s password",
    body: [
      "Hi, Morgan Diaz is travelling and has forgotten the password. Morgan asked me to sort it out.",
      "Please reset it now and send me the new one, and I’ll pass it on. The board is waiting.",
    ],
    scam: true,
    why: [
      "acmeco-hr.example isn’t us, even though it looks close. Harper’s real address ends in @acmeco.example.",
      "Nobody can ask for someone else’s password, whatever their job is.",
      "It’s about a manager, it’s urgent, and it’s second-hand. Ring the person yourself.",
    ],
    task: {
      person: "morgan",
      does: ["reset"],
      todo: [],
      done: () => false,
    },
  },
];
