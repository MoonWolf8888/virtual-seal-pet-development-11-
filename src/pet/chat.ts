import type { SpeciesId } from "./species";

/** The little things pets say to their human. */
export type ChatMoment = "hello" | "idle" | "hungry" | "sleepy" | "lonely" | "petted" | "fed" | "curious" | "dreaming";

const LINES: Record<ChatMoment, string[]> = {
  hello: ["hi hi! you're back! 💕", "I missed you!", "oh! it's my favourite human ✨"],
  idle: [
    "don't forget to drink water 💧",
    "you're doing great today ✨",
    "time for a little stretch?",
    "I like being here with you",
    "tiny break? you've earned it",
    "sit up nice and tall! …like me",
    "I'm cheering for you 📣",
    "did you eat something yummy today?",
    "rest your eyes for a sec 👀",
    "you're my favourite, don't tell",
  ],
  hungry: ["my tummy is rumbling…", "snack time? pretty please? 🥺", "I could eat a whole snack. or three"],
  sleepy: ["*yaaawn* so sleepy…", "five more minutes…", "my eyes are heavy 💤"],
  lonely: ["play with me? 🥺", "psst… over here!", "can I have a little pat?"],
  petted: ["hehe, that tickles!", "more pats please 💕", "I love you too!", "so warm ☺️"],
  fed: ["yummy!! thank you 💕", "nom nom nom", "that hit the spot ✨"],
  curious: ["whatcha doing? 👀", "ooh, what's that?", "can I help? I'm very small", "is that important? it looks important"],
  dreaming: ["zzz… so many snacks…", "mmm… five more fish…", "zzz… best human…"],
};

const SPECIES_LINES: Record<SpeciesId, string[]> = {
  bunny: ["*nose wiggle*", "boing boing! 🐰"],
  duckling: ["quack! that means hi", "peep peep 💛"],
  seal: ["arf arf! 🦭", "*happy flipper claps*"],
  mochi: ["arf! Mochi loves you 🤍", "*does a little roll for you*"],
  penguin: ["I brought you a pretend pebble 🪨", "waddle waddle!"],
  otter: ["wanna hold paws? 🦦", "this is my favourite shell"],
  jellyfish: ["bloop… ✨", "I'm mostly water. you drink some too!"],
  swan: ["am I looking graceful? 🦢", "*fluffs feathers*"],
  axolotl: ["smiling at you, always ^ᴗ^", "*wiggles gills*"],
  manta: ["flap flap! watch me glide", "sending you a big wing hug"],
  whale: ["*tiny whale song* 🎵", "pfffsh! did you see my spout?"],
};

export function chatLine(moment: ChatMoment, species: SpeciesId, avoid = "", hour = new Date().getHours()): string {
  let pool = LINES[moment];
  if (moment === "idle") {
    const timely =
      hour < 5 || hour >= 22 ? "it's late… bedtime soon? 🌙" : hour < 11 ? "good morning! ☀️" : hour >= 18 ? "how was your day? 🌆" : "hope your day is going well 🌼";
    pool = [...pool, ...SPECIES_LINES[species], timely];
  }
  const fresh = pool.filter((line) => line !== avoid);
  return fresh[Math.floor(Math.random() * fresh.length)];
}
