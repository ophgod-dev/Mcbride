export type RoundStatus = "DRAFT" | "ACTIVE" | "CLOSED";

export interface Evaluator {
  id: string;
  name: string;
  email: string;
  role: string;
  completed: boolean;
  completedAt: string | null;
}

export interface Resident {
  id: string;
  name: string;
}

export interface RoundDetailData {
  id: string;
  name: string;
  status: RoundStatus;
  minResponses: number;
  evaluators: Evaluator[];
  residents: Resident[];
}

export interface InviteLink {
  name: string;
  email: string;
  role: string;
  url: string;
}
