import { Globe, Lock, ShieldCheck } from "lucide-react";

// The three kinds of group and the words for roles (components/groups).

export const KINDS = {
  public: {
    label: "Public",
    icon: Globe,
    color: "sky",
    text: "Shows in Find groups. Anyone can join and chat straight away.",
  },
  approval: {
    label: "Approval",
    icon: ShieldCheck,
    color: "violet",
    text: "Shows in Find groups. You or a co-leader say yes to each request.",
  },
  private: {
    label: "Private",
    icon: Lock,
    color: "amber",
    text: "Never shown publicly. People join by an invite to their username or your invite link.",
  },
};

export const ROLE_LABEL = { leader: "Leader", coleader: "Co-leader", member: "Member" };

export const peopleCount = (n) => `${n} ${n === 1 ? "person" : "people"}`;
