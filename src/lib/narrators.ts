export type NarratorProfile = {
  id: string;
  name: string;
  handle: string;
  voice: string;
  style: string;
  bio: string;
};

export const NARRATORS: NarratorProfile[] = [
  { id: "maya", name: "Maya Lane", handle: "@midnightmosaic", voice: "Joanna", style: "Warm, expressive, conversational, lightly curious", bio: "Personal stories and unexpected twists" },
  { id: "ethan", name: "Ethan Brooks", handle: "@quietplotline", voice: "Matthew", style: "Calm, clear, thoughtful, natural pacing", bio: "Confessions, dilemmas and thoughtful endings" },
  { id: "sasha", name: "Sasha Reed", handle: "@theplotpocket", voice: "Salli", style: "Bright, energetic, friendly, playful", bio: "Funny moments and everyday surprises" },
  { id: "noah", name: "Noah Ellis", handle: "@afterhoursnotes", voice: "Joey", style: "Low-key, steady, engaging storyteller", bio: "Mysteries and slow-burn reveals" },
  { id: "ava", name: "Ava Morgan", handle: "@smallworldstories", voice: "Kendra", style: "Confident, empathetic, lively but measured", bio: "Family, friendship and life lessons" }
];

export const STORY_CATEGORIES = [
  "AITA-style dilemma",
  "Unexpected kindness",
  "Friendship",
  "Family moment",
  "Workplace story",
  "School life",
  "Mystery",
  "Funny confession",
  "Relationship misunderstanding",
  "Small-town surprise"
] as const;

export const STORY_TONES = ["Funny", "Heartwarming", "Suspenseful but non-graphic", "Reflective", "Unexpected twist"] as const;

export function getNarrator(id: string) {
  return NARRATORS.find((narrator) => narrator.id === id) || NARRATORS[0];
}
