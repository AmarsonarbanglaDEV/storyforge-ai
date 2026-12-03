export type NarratorProfile = {
  id: string;
  name: string;
  handle: string;
  voice: string;
  style: string;
  bio: string;
};

export const NARRATORS: NarratorProfile[] = [
  { id: "cora", name: "Calm Cora", handle: "@calmcora_stories", voice: "coral", style: "calm, dry humor, like telling a friend a secret", bio: "Warm everyday stories and quiet twists" },
  { id: "dave", name: "Deep Dave", handle: "@deepdave_tales", voice: "onyx", style: "steady, low-key, thoughtful suspense without sounding frightening", bio: "Thoughtful dilemmas and gentle mysteries" },
  { id: "hana", name: "Hyper Hana", handle: "@hyperhana_here", voice: "nova", style: "energetic, expressive, friendly and quick-paced", bio: "Funny moments and lively confessions" },
  { id: "sam", name: "Sage Sam", handle: "@sagesam_notes", voice: "sage", style: "thoughtful, reflective, curious and fond of a clever twist", bio: "Reflective stories with meaningful endings" }
];

export const STORY_CATEGORIES = [
  "AITA",
  "Revenge",
  "TIFU",
  "Relationships",
  "Confession",
  "Friendship",
  "Family",
  "Workplace",
  "School",
  "Mystery",
  "Kindness"
] as const;

export const STORY_TONES = [
  "Funny",
  "Heartwarming",
  "Reflective",
  "Light suspense with a non-graphic twist",
  "Unexpected but believable"
] as const;

export function getNarrator(id: string) {
  return NARRATORS.find((narrator) => narrator.id === id) || NARRATORS[0];
}
