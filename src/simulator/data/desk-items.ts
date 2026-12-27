// Things you can buy for your desk. The first group changes how the
// simulator works; the rest are only there because a desk should be yours.

export type DeskItem = {
  id: "keyboard" | "headset" | "screen" | "mug" | "plant" | "tidy" | "lamp" | "cat";
  name: string;
  price: number;
  about: string;
  useful?: boolean;
};

export const DESK_ITEMS: DeskItem[] = [
  {
    id: "keyboard",
    name: "Clicky keyboard",
    price: 45,
    about: "Press Tab in the terminal and it finishes the command for you.",
    useful: true,
  },
  {
    id: "headset",
    name: "Proper headset",
    price: 60,
    about: "No more “sorry, say that again?” People answer you sooner.",
    useful: true,
  },
  {
    id: "screen",
    name: "Second screen",
    price: 120,
    about: "Keeps what the person said in view while you use the other tools.",
    useful: true,
  },
  { id: "mug", name: "Red mug", price: 10, about: "Tea. Always slightly too cold." },
  { id: "plant", name: "Desk plant", price: 15, about: "Waters itself, because you’re busy." },
  { id: "tidy", name: "Cable tidy", price: 20, about: "Deals with whatever is going on under there." },
  { id: "lamp", name: "Warm lamp", price: 30, about: "Better than the ceiling lights." },
  { id: "cat", name: "Office cat", price: 80, about: "Not on the approved list. Morgan is pretending not to notice." },
];
