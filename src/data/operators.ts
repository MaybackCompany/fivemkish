// Real operators (Discord avatars snapshotted to local webp). CANONICAL
// attribution source for the humans behind FiveM Coach / Quasar Store —
// consumed by the landing TeamPartner section and the /about team section.
// Icons stay with the consumers (lucide imports differ per surface); this
// module is plain data so server components can import it directly.

export interface OperatorRecord {
  id: string;
  name: string;
  role: string;
  title: string;
  creds: string;
  img: string;
}

export const OPERATORS: OperatorRecord[] = [
  {
    id: "kishi",
    name: "Kishi",
    role: "Founder",
    title: "Founder, FiveM Coach",
    creds: "Co-founder, Quasar Store · Business advisor",
    img: "/landing-v2-assets/operators/kishi.webp",
  },
  {
    id: "quasar",
    name: "Quasar",
    role: "Founder",
    title: "Founder, Quasar Store",
    creds: "Co-founder, FiveM Coach",
    img: "/landing-v2-assets/operators/quasar.webp",
  },
  {
    id: "red",
    name: "RED",
    role: "Developer",
    title: "Developer, Quasar Store",
    creds: "IT consultant · Data analyst",
    img: "/landing-v2-assets/operators/red.webp",
  },
  {
    id: "cruze",
    name: "Cruze",
    role: "Developer",
    title: "Full-stack developer",
    creds: "Largest FiveM GPT · 200k+ users",
    img: "/landing-v2-assets/operators/cruze.webp",
  },
];

