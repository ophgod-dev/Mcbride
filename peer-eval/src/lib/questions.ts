// The 8 fixed evaluation questions, scored on a 7-point scale.
// 1 = 매우 낮음, 7 = 매우 우수함.

export const QUESTIONS: { id: QuestionKey; label: string }[] = [
  { id: "q1", label: "진료 및 과업무를 효과적이고 신뢰성 있게 수행하는가?" },
  { id: "q2", label: "공동 업무 수행에 적극적으로 기여하는가?" },
  { id: "q3", label: "동료를 존중하며 효과적으로 소통하는가?" },
  { id: "q4", label: "정직하고 책임감 있는 태도로 신뢰를 주는가?" },
  { id: "q5", label: "환자와 환자 가족에게 친절하고 효과적으로 커뮤니케이션 하는가?" },
  { id: "q6", label: "피드백을 수용하고 발전하려는 노력을 보이는가?" },
  { id: "q7", label: "미래에 함께 일하고 싶을 정도로 충분히 매력적인 동료인가?" },
  { id: "q8", label: "나의 가족이 안과적 문제가 있는 경우 적극적으로 추천할 만한 의사인가?" },
];

export type QuestionKey = "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "q7" | "q8";

export const QUESTION_KEYS: QuestionKey[] = [
  "q1",
  "q2",
  "q3",
  "q4",
  "q5",
  "q6",
  "q7",
  "q8",
];

export const SCALE_MIN = 1;
export const SCALE_MAX = 7;

export const SCALE_LABELS: Record<number, string> = {
  1: "매우 낮음",
  7: "매우 우수함",
};
