export type TestimonialId = "reem" | "teelee" | "tom";

export const STORY_IDS: readonly TestimonialId[] = ["reem", "teelee", "tom"];

export function nextTestimonialId(current: TestimonialId): TestimonialId {
  return STORY_IDS[(STORY_IDS.indexOf(current) + 1) % STORY_IDS.length];
}
