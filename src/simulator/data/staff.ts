import type { Person } from "../types";

// Everyone else at the company, so Directory is as full as a real one and
// there's always someone who has forgotten a password.

type Entry = [name: string, job: string, staffNumber: string, weeks: number, groups?: string[]];

const TEAMS: Record<string, { manager: string; folder?: string; people: Entry[] }> = {
  Creative: {
    manager: "Sunny Kapoor",
    folder: "Creative",
    people: [
      ["Wren Castillo", "Graphic designer", "36120", 7],
      ["Odell Marsh", "Video editor", "36418", 3],
    ],
  },
  Finance: {
    manager: "Priya Shah",
    folder: "Finance",
    people: [
      ["Hollis Grant", "Accounts assistant", "22406", 11],
      ["Mina Okafor", "Financial analyst", "22873", 2],
      ["Teo Lindqvist", "Credit controller", "22951", 8, ["Payroll users"]],
    ],
  },
  HR: {
    manager: "Harper Nguyen",
    folder: "HR",
    people: [
      ["Esme Vaughn", "Recruiter", "40522", 5],
      ["Dara Whitlock", "Training coordinator", "40638", 9],
    ],
  },
  Operations: {
    manager: "Emery Scott",
    folder: "Operations",
    people: [
      ["Ivo Petrov", "Warehouse supervisor", "27315", 6],
      ["Lupe Navarro", "Delivery planner", "27482", 1],
      ["Shay Donovan", "Stock controller", "27590", 12],
    ],
  },
  Retail: {
    manager: "Alex Rivera",
    people: [
      ["Beau Ferris", "Shop assistant", "35307", 10],
      ["Kiri Tamihana", "Shop supervisor", "35449", 4, ["Store managers"]],
      ["Yusuf Demir", "Shop assistant", "35671", 2],
    ],
  },
  Sales: {
    manager: "Jamie Chen",
    folder: "Sales",
    people: [
      ["Anika Rao", "Sales adviser", "28914", 6, ["CRM users"]],
      ["Corin Blythe", "Account manager", "28977", 9, ["CRM users", "Projects-Share-Edit"]],
      ["Leilani Foster", "Sales adviser", "29016", 3, ["CRM users"]],
    ],
  },
  Support: {
    manager: "Drew Santos",
    folder: "Support",
    people: [
      ["Bram Osei", "Support adviser", "33702", 8, ["CRM users"]],
      ["Tilly Marchetti", "Support adviser", "33815", 5, ["CRM users"]],
      ["Zev Abrams", "Team leader", "33498", 13, ["CRM users"]],
    ],
  },
};

const idOf = (name: string) => name.toLowerCase().replace(" ", ".");

export const STAFF: Record<string, Person> = Object.fromEntries(
  Object.entries(TEAMS).flatMap(([department, { manager, folder, people }]) =>
    people.map(([name, job, staffNumber, weeks, groups = []]) => [
      idOf(name),
      {
        name,
        job,
        department,
        manager,
        staffNumber,
        email: `${idOf(name)}@mail.example`,
        password: `Changed ${weeks} week${weeks === 1 ? "" : "s"} ago`,
        groups: ["All staff", ...(folder ? [folder] : []), ...groups],
      } satisfies Person,
    ]),
  ),
);
