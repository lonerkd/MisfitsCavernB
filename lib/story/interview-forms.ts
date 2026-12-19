// Each form's own seven story-interview questions (BACKLOG 3.80, stream G), in the same order and under the same answer keys as
// film's (`./interview.ts` INTERVIEW_QUESTIONS), so stored answers never depend on the words they were asked in. Kept apart from
// ./interview so the editor ships these words only when the interview is opened.

import type { CreativeForm } from './forms';
import { INTERVIEW_QUESTIONS, type InterviewQuestion } from './interview';

type Words = Pick<InterviewQuestion, 'question' | 'why' | 'placeholder'>;
type FormQuestions = Record<InterviewQuestion['id'], Words>;

// Each form's seven questions, in the same order and under the same keys as film's.
const FORM_QUESTIONS: Partial<Record<CreativeForm, FormQuestions>> = {
  music: {
    premise: { question: 'What is the song about, in one line?', why: 'A song that can be said in one line can be written toward it: every verse either sharpens that line or drifts from it.', placeholder: 'Leaving the town that raised you, and missing it on the first night.' },
    protagonistWant: { question: 'Who is singing, and who are they singing to?', why: 'A clear singer and listener give the lyric its voice. "I" to "you" is different from a story told about someone else.', placeholder: 'Me, to my younger brother who stayed behind.' },
    protagonistNeed: { question: 'What should the listener feel by the end that they did not at the start?', why: 'A song moves a feeling somewhere. Knowing where it lands tells you what the last chorus and the outro have to do.', placeholder: 'That leaving was right, and that it still hurts.' },
    centralConflict: { question: 'What is the tension the song cannot easily settle?', why: 'Without a pull in two directions a lyric is a list. The tension is what the verses argue about and the chorus tries to answer.', placeholder: 'I want to go back, and I know I cannot.' },
    theme: { question: 'What is the hook: the title line the chorus is built on?', why: 'The hook is what people sing back. Write it first and the chorus has a centre to turn around.', placeholder: 'Streetlights don\'t know my name.' },
    ending: { question: 'How does it end: resolve, fade out, or leave it open?', why: 'The ending decides the last section. A resolution needs a final chorus that lands; an open end can stop on a question.', placeholder: 'Open: the last line repeats without the answer.' },
    turningPoints: { question: 'List the sections in order, one per line, with what each one says.', why: 'Each section does a job. Naming what each says shows where the song repeats itself and where the bridge has to turn it.', placeholder: 'Packing the car\nThe first night away\nCalling home\nThe road at dawn' },
  },
  book: {
    premise: { question: 'What is the book, in one sentence?', why: 'If you can say the book in a line, every chapter can be tested against it. For nonfiction, say the idea it argues.', placeholder: 'A cartographer discovers her maps are changing the land they describe.' },
    protagonistWant: { question: 'Whose book is it, and what do they want? For nonfiction: who is the reader, and what do they want?', why: 'A want gives the book its line. Chapters either bring the main character, or the reader, closer to it or push them away.', placeholder: 'To redraw the map that drowned her village.' },
    protagonistNeed: { question: 'What must change in them by the last page?', why: 'The change is what the reader remembers. Knowing it lets you plant the first sign of it early.', placeholder: 'To stop believing she can control the world by describing it.' },
    centralConflict: { question: 'What stands in the way?', why: 'A force that pushes back gives every chapter something to push against. Name the person, the system, or the flaw.', placeholder: 'The guild that pays for her maps, and her own pride.' },
    theme: { question: 'What does the book argue, in one phrase?', why: 'The theme is not a chapter, but it tells you which chapters belong and which can go.', placeholder: 'Naming a thing is a kind of power, and a kind of harm.' },
    ending: { question: 'How does it end?', why: 'Seeing the last chapter first lets you write toward it and plant what it needs.', placeholder: 'She burns the last map and walks the coast without one.' },
    turningPoints: { question: 'List the chapters or turning points, in order, one per line.', why: 'Each turning point becomes a chapter heading in the skeleton, matched to a beat of the structure you chose.', placeholder: 'The first change\nThe guild\'s offer\nThe flood\nThe last map' },
  },
  game: {
    premise: { question: 'What is the game, in one line?', why: 'One line keeps the team honest: a level or a mechanic either serves it or does not.', placeholder: 'A lighthouse keeper turns the beam to move the ships and the monsters.' },
    protagonistWant: { question: 'What does the player do, again and again (the core verb)?', why: 'The core verb is what every level is built around. If it is not fun on its own, no content saves it.', placeholder: 'Aim the light.' },
    protagonistNeed: { question: 'What should the player have mastered by the end?', why: 'Mastery is the arc of a game. Knowing the end skill tells you what each level must teach on the way.', placeholder: 'Splitting the beam to hold two threats at once.' },
    centralConflict: { question: 'What pushes back: enemies, time, the puzzle itself?', why: 'Resistance is what makes the verb interesting. Name it, and each level becomes a new arrangement of it.', placeholder: 'The dark: anything outside the light moves.' },
    theme: { question: 'What should playing it feel like, in one phrase?', why: 'The feeling of play decides pacing, sound and how hard it is. It is the test for every design choice.', placeholder: 'Calm vigilance, then panic.' },
    ending: { question: 'How does it end: a story ending, a final level, or a run that ends?', why: 'The ending shapes the whole arc. A story needs a last level that pays off; an endless game needs a reason to start again.', placeholder: 'The last night: every ship home, then the light goes out.' },
    turningPoints: { question: 'List the levels or story beats in order, one per line.', why: 'Each one becomes a level or beat in the skeleton, matched to the structure you chose.', placeholder: 'The first ship\nFog\nThe second beam\nThe storm' },
  },
  podcast: {
    premise: { question: 'What is the show or this episode about, in one line?', why: 'A one-line episode can be cut to: every segment either serves it or goes.', placeholder: 'Why the town\'s only cinema survived when the others closed.' },
    protagonistWant: { question: 'Who is the listener, and what do they want from it?', why: 'Knowing who listens, and why, tells you what to explain and what to skip.', placeholder: 'People who love old cinemas and want the story behind one.' },
    protagonistNeed: { question: 'What should they know or feel by the end?', why: 'An episode lands somewhere. Knowing where tells you what the last segment has to do.', placeholder: 'That one stubborn person kept it open.' },
    centralConflict: { question: 'What is the question or tension that keeps them listening?', why: 'An open question is the engine of audio. Name it, and open it early.', placeholder: 'How did it make money when nobody came?' },
    theme: { question: 'What is the idea underneath, in one phrase?', why: 'The idea underneath decides which stories and clips belong.', placeholder: 'Places survive because someone refuses to let go.' },
    ending: { question: 'How does it end?', why: 'Knowing the last line lets you set it up from the first minute.', placeholder: 'The owner\'s answer, in her own voice.' },
    turningPoints: { question: 'List the segments in order, one per line.', why: 'Each segment becomes a heading in the script, matched to the structure you chose.', placeholder: 'The cold open\nThe last screening\nThe owner\nThe answer' },
  },
  youtube: {
    premise: { question: 'What is the video, in one line (could it be the title)?', why: 'If the line works as a title, the video has a promise to keep, and every section either keeps it or wastes time.', placeholder: 'I rebuilt a 1960s camera with parts from a hardware store.' },
    protagonistWant: { question: 'Who is watching, and what do they want?', why: 'The viewer decides in seconds. Knowing what they came for tells you what goes first.', placeholder: 'Film hobbyists who want to know if it really works.' },
    protagonistNeed: { question: 'What do they get by the end: a skill, an answer, a feeling?', why: 'The payoff is the reason they stayed. Name it so the hook can promise it.', placeholder: 'The first roll of film, developed, on screen.' },
    centralConflict: { question: 'What could go wrong, or what is the open question?', why: 'Stakes keep people watching. A video with nothing at risk loses them at the middle.', placeholder: 'The shutter keeps jamming.' },
    theme: { question: 'What is the hook: the first five seconds?', why: 'Most people leave in the first seconds. Write the hook before anything else.', placeholder: 'The camera, in pieces, and the first frame it shot.' },
    ending: { question: 'How does it end, and what do you ask the viewer to do?', why: 'One clear ending and one clear next step. Two calls to action are none.', placeholder: 'The photos, then "the build plans are linked".' },
    turningPoints: { question: 'List the sections in order, one per line.', why: 'Each becomes a section heading in the script, matched to the structure you chose.', placeholder: 'The broken camera\nThe parts run\nThe jam\nThe first roll' },
  },
  blog: {
    premise: { question: 'What is the piece saying, in one sentence?', why: 'If you cannot say it in a sentence, the reader cannot either. Every section is tested against that line.', placeholder: 'Small venues keep music scenes alive more than streaming does.' },
    protagonistWant: { question: 'Who is reading, and what do they want?', why: 'Knowing the reader decides how much to explain and where to start.', placeholder: 'Local musicians deciding where to play.' },
    protagonistNeed: { question: 'What should they do or believe after reading?', why: 'A piece moves the reader somewhere. Name where, and the ending writes itself.', placeholder: 'Book a small room before a big one.' },
    centralConflict: { question: 'What do they believe now that you are arguing against?', why: 'An argument needs a view to push against. Name the common belief you are taking on.', placeholder: 'That playlists are the only way to grow.' },
    theme: { question: 'What is the headline?', why: 'A headline is the piece\'s promise. Writing it first keeps the draft honest.', placeholder: 'The 80-cap room is still the best stage in town.' },
    ending: { question: 'How does it end?', why: 'The last line is what gets shared. Know it before you start.', placeholder: 'A list of five rooms worth playing.' },
    turningPoints: { question: 'List the sections in order, one per line.', why: 'Each becomes a heading in the draft, matched to the structure you chose.', placeholder: 'The packed room\nWhat streaming does\nWhat rooms do\nFive rooms' },
  },
  design: {
    premise: { question: 'What is it, and what is it for, in one line (the brief)?', why: 'A one-line brief is the test for every idea: it either answers the brief or it is decoration.', placeholder: 'A poster for a night of local bands that makes people come early.' },
    protagonistWant: { question: 'Who is it for, and what should they do after seeing it?', why: 'Design works on someone. Knowing who, and what they should do, decides what is biggest.', placeholder: 'Students walking past; scan the code and come.' },
    protagonistNeed: { question: 'What one feeling or idea must it get across?', why: 'A piece that says one thing clearly beats one that says five. Name the one.', placeholder: 'Loud, close and cheap.' },
    centralConflict: { question: 'What are the limits: size, brand rules, budget, deadline?', why: 'Constraints are the design problem. Knowing them early saves a direction that cannot be printed.', placeholder: 'A3, two colours, the venue\'s logo, printed by Friday.' },
    theme: { question: 'What three words describe how it should look?', why: 'Three words give every choice of colour and type something to answer to.', placeholder: 'Rough, warm, crowded.' },
    ending: { question: 'Where will it live: print, screen, a wall, a shelf?', why: 'Where it is seen decides its size, contrast and what must read from across a street.', placeholder: 'Taped to lampposts and in the venue window.' },
    turningPoints: { question: 'List the stages or pieces in order, one per line.', why: 'Each becomes a heading in the brief, matched to the structure you chose.', placeholder: 'Research\nThumbnails\nTwo directions\nFinal' },
  },
  advertising: {
    premise: { question: 'What is the one thing this ad must say?', why: 'An ad that says one thing is remembered. Every line is tested against it.', placeholder: 'Our bikes fold small enough for the bus.' },
    protagonistWant: { question: 'Who is it for, and what do they want?', why: 'The audience\'s own want is the way in. Talk about them before the product.', placeholder: 'Commuters who want to skip the traffic.' },
    protagonistNeed: { question: 'What should they do after seeing it?', why: 'One action, clearly asked for. An ad without one is a mood.', placeholder: 'Book a free test ride.' },
    centralConflict: { question: 'What is the problem in their life the product solves?', why: 'The problem is what makes the product matter. Show it before the answer.', placeholder: 'An hour a day sitting in traffic.' },
    theme: { question: 'What is the line people will remember?', why: 'The line is what survives the ad. Write it before the script.', placeholder: 'Fold the traffic.' },
    ending: { question: 'How does it end: the product, the line, the action?', why: 'The last seconds are the ones remembered. Decide their order.', placeholder: 'The bike folds, the bus doors close, the line.' },
    turningPoints: { question: 'List the beats of the spot in order, one per line.', why: 'Each becomes a beat heading in the script, matched to the structure you chose.', placeholder: 'Stuck in traffic\nThe fold\nThe bus\nThe line' },
  },
};
FORM_QUESTIONS.series = {
  ...Object.fromEntries(INTERVIEW_QUESTIONS.map((q) => [q.id, { question: q.question, why: q.why, placeholder: q.placeholder }])) as FormQuestions,
  premise: { question: 'What is the show, and this episode, in one sentence?', why: 'A series has an engine that makes episodes; an episode has its own story inside it. Saying both keeps each episode on the show.', placeholder: 'A night-shift vet, and the night a racehorse comes in.' },
  turningPoints: { question: 'List the episode\'s turns in order, one per line (each act out, if it has acts).', why: 'Each turn becomes a scene in the skeleton, matched to a beat of the structure you chose.', placeholder: 'The horse arrives\nThe owner lies\nThe surgery\nMorning' },
};
FORM_QUESTIONS.documentary = {
  ...Object.fromEntries(INTERVIEW_QUESTIONS.map((q) => [q.id, { question: q.question, why: q.why, placeholder: q.placeholder }])) as FormQuestions,
  protagonistWant: { question: 'Who do we follow, and what do they want?', why: 'A documentary needs someone the camera can follow toward something. Their want is the line the film follows.', placeholder: 'The last ferry captain, who wants one more season.' },
  centralConflict: { question: 'What question does the film try to answer, or what stands in their way?', why: 'A documentary is driven by a question or an obstacle. Name it so the edit has a spine.', placeholder: 'Will the council keep the ferry running?' },
  turningPoints: { question: 'List the sequences you expect, in order, one per line.', why: 'Real life does not follow a plan, but a planned spine tells you what to shoot. Each becomes a sequence in the outline.', placeholder: 'The last summer\nThe council meeting\nThe storm\nThe final crossing' },
};

/** The questions a form's interview asks, in order: film's unless the form has its own. */
export function interviewQuestions(form: CreativeForm | null | undefined): readonly InterviewQuestion[] {
  const own = form ? FORM_QUESTIONS[form] : undefined;
  if (!own) return INTERVIEW_QUESTIONS;
  return INTERVIEW_QUESTIONS.map((q) => ({ id: q.id, ...own[q.id] }));
}

