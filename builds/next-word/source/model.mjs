// How a language model picks its next word: every candidate has a score, the scores become chances, and one is drawn.
// The sentences and their scores were written by hand for this page. The sums below are the ones a real model uses.
export const STARTS = { cat: ["The", "cat", "sat", "on", "the"], email: ["Thanks", "for", "your"] };
const END = null;
// each place in a sentence: [word, score, the place it leads to]
export const PLACES = {
  cat: [["mat", 6.1, "link"], ["sofa", 5.6, "link"], ["floor", 5.2, "link"], ["roof", 4.6, "link"], ["shelf", 4.3, "link"], ["laptop", 3.9, "link"], ["piano", 3.3, "link"], ["moon", 1.6, "link"]],
  link: [["and", 5.7, "and"], [".", 4.9, END], ["while", 4.4, "while"], ["because", 4.2, "because"], ["until", 4.0, "until"]],
  and: [["purred", 5.4, "purred"], ["fell", 5.0, "fell"], ["stared", 4.9, "stared"], ["yawned", 4.6, "stop"], ["waited", 4.4, "waited"], ["refused", 3.4, "refused"], ["sang", 1.8, "stop"]],
  purred: [[".", 5.6, END], ["loudly", 5.2, "stop"], ["softly", 4.8, "stop"], ["once", 3.4, "stop"], ["angrily", 1.9, "stop"]],
  fell: [["asleep", 6.4, "stop"], ["off", 4.5, "stop"], ["over", 3.9, "stop"], ["in", 1.9, "in"]],
  in: [["love", 5.6, "stop"], ["again", 3.6, "stop"], ["anyway", 2.6, "stop"]],
  stared: [["at", 6.0, "at"], ["back", 4.3, "stop"], [".", 4.1, END], ["blankly", 3.8, "stop"]],
  at: [["me", 5.7, "stop"], ["us", 4.9, "stop"], ["nothing", 4.8, "stop"], ["dinner", 4.2, "stop"], ["God", 1.8, "stop"]],
  waited: [["for", 5.9, "for"], [".", 4.6, END], ["quietly", 4.3, "stop"]],
  for: [["dinner", 5.9, "stop"], ["me", 4.8, "stop"], ["lunch", 4.6, "stop"], ["rain", 2.9, "stop"], ["Monday", 1.7, "stop"]],
  refused: [["to", 6.5, "to"], [".", 3.2, END]],
  to: [["move", 6.0, "stop"], ["leave", 5.1, "stop"], ["share", 4.4, "stop"], ["blink", 3.3, "stop"], ["resign", 1.6, "stop"]],
  while: [["I", 5.6, "i"], ["we", 4.8, "i"], ["nobody", 2.6, "i"]],
  i: [["worked", 5.3, "stop"], ["slept", 5.0, "stop"], ["cooked", 4.8, "stop"], ["watched", 4.5, "stop"], ["juggled", 1.6, "stop"]],
  because: [["it", 6.2, "it"], ["I", 3.1, "i"]],
  it: [["was", 6.3, "was"], ["could", 4.6, "stop"]],
  was: [["warm", 5.7, "stop"], ["tired", 5.4, "stop"], ["sunny", 4.7, "stop"], ["empty", 3.8, "stop"], ["Tuesday", 1.7, "stop"]],
  until: [["dinner", 5.5, "stop"], ["dark", 5.1, "stop"], ["morning", 4.6, "stop"], ["spring", 2.7, "stop"]],
  stop: [[".", 7.5, END], ["!", 4.1, END]],
  full: [[".", 6.5, END], ["!", 4.0, END]],
  email: [["email", 6.0, "after"], ["help", 5.7, "after"], ["patience", 5.2, "after"], ["time", 5.1, "after"], ["message", 4.9, "after"], ["support", 4.4, "after"], ["order", 4.0, "after"], ["banana", 0.9, "after"]],
  after: [["today", 5.3, "today"], [".", 5.0, END], ["and", 4.7, "sorry"], ["again", 4.2, "full"], ["Susan", 2.4, "full"]],
  today: [[".", 6.2, END], ["!", 4.6, END]],
  sorry: [["sorry", 6.0, "sorryfor"], ["goodbye", 2.6, "full"]],
  sorryfor: [["for", 6.4, "the"], ["again", 4.2, "full"]],
  the: [["the", 6.2, "delay"], ["everything", 3.4, "full"]],
  delay: [["delay", 6.3, "full"], ["wait", 5.5, "full"], ["noise", 4.3, "full"], ["smell", 1.5, "full"]],
};
// Scores become chances: softmax, with every score divided by the temperature first. At zero the top score takes everything.
export function chances(place, temperature) {
  const s = PLACES[place].map((c) => c[1]), top = Math.max(...s);
  if (temperature < 0.05) return s.map((v) => (v === top ? 1 : 0));
  const e = s.map((v) => Math.exp((v - top) / temperature)), sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}
// Slices run clockwise from the pointer; a slice's share of the turn is its chance. `at` is a fraction of a turn, 0 to 1.
export function sliceAt(p, at) { let sum = 0; for (let i = 0; i < p.length; i++) { sum += p[i]; if (at < sum) return i; } return p.length - 1 - [...p].reverse().findIndex((v) => v > 0); }
