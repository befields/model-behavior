// What the game teaches: common AI terms, one floor each, in plain words. The floor cards, the
// "what the real tool does" cards, the check questions, the why lines for every mistake, and the
// floor-5 guardrails. Every technical line here is listed, with its source, in docs/facts.md.
// The general edition names the open source projects instead of Red Hat products.
import { OPEN_EDITION } from '../brand';
import type { Refusal } from '../game/types';

export * from './cards.ts';
export * from './policy.ts';
import { oneLine, MODEL_LABEL, DOCS_LABEL } from './cards.ts';

// ---------------------------------------------------------------- floors
/** A label checked by reading it (shown on floor cards and why cards). */
export interface Compare { label: string; value: string; ok?: boolean; list?: string[]; listLabel?: string; okText?: string; badText?: string }
export interface Question { id: string; q: string; right: string; wrong: [string, string]; why: string }
export interface Product { name: string; line: string; docs: string[] }
export interface FloorLesson {
  floor: number;
  /** The AI terms this floor teaches. */
  terms: string[];
  /** The rule this floor's puzzles enforce, in plain words. */
  rule: string;
  /** What the terms mean, in everyday words. */
  term: string;
  /** Worked examples on the floor card. */
  examples?: Compare[];
  /** Floor card: two plain objectives. */
  objectives: string[];
  /** End screen: "You can now …". */
  youCan: string;
  /** HUD objective while the room is in play. */
  objective: string;
  product: Product;
  questions: Question[];
}

const RH = !OPEN_EDITION;
const DOCS = {
  ai: 'redhat.com/en/topics/ai',
  llm: 'redhat.com/en/topics/ai/what-are-large-language-models',
  inference: 'redhat.com/en/topics/ai/what-is-ai-inference',
  rag: 'redhat.com/en/topics/ai/what-is-retrieval-augmented-generation',
  ragVsTuning: 'redhat.com/en/topics/ai/rag-vs-fine-tuning',
  injection: 'redhat.com/en/blog/ai-security-defending-against-prompt-injection-and-unsafe-actions',
  instructlabTopic: 'redhat.com/en/topics/ai/what-is-instructlab',
  instructlab: 'github.com/instructlab',
  granite: 'ibm.com/granite',
  vllm: 'vllm.ai',
  rhai: 'redhat.com/en/products/ai',
  inferenceProduct: 'redhat.com/en/products/ai/inference-server',
  openshiftAI: 'redhat.com/en/products/ai/openshift-ai',
  kubeflow: 'kubeflow.org',
  trustyai: 'trustyai.org/docs/main/main',
};

export const LESSONS: FloorLesson[] = [
  {
    floor: 1,
    terms: ['AI model', 'training data'],
    rule: 'Good data in, good answers out.',
    term: 'An AI model is a program that learns patterns from examples. Those examples are its training data. If the data is wrong, the model learns wrong answers.',
    examples: [
      { label: 'A data card', value: 'Ice is cold', ok: true, okText: '✓ True: good training data. Collect it.' },
      { label: 'Another', value: 'Ice is hot', ok: false, badText: '✗ False: the model would learn it. Leave it.' },
    ],
    objectives: [
      'Collect the data cards, then train the model in the lab.',
      'One card is plainly false. Leave it, or the model will learn it and repeat it.',
    ],
    youCan: 'explain what training data is, and why bad data makes a bad AI model.',
    objective: 'Collect only the true data cards, train the model in the lab, take it out through the gate.',
    product: {
      name: 'InstructLab',
      line: 'An open source community project: from a handful of examples written by people, it generates a large amount of training data.',
      docs: RH ? [DOCS.instructlabTopic, DOCS.llm] : [DOCS.instructlab, DOCS.llm],
    },
    questions: [
      { id: 'q1a', q: 'What is training data?', right: 'The examples an AI model learns from', wrong: ['The answers the model gives people', 'The computer the model runs on'], why: 'A model learns patterns from examples. Those examples are its training data.' },
      { id: 'q1b', q: 'A model was trained on data full of mistakes. What happens?', right: 'It repeats those mistakes in its answers', wrong: ['It spots the mistakes and fixes them', 'Nothing: the data stops mattering after training'], why: 'A model can only learn what its data shows it. Wrong data in, wrong answers out.' },
    ],
  },
  {
    floor: 2,
    terms: ['LLM', 'open model'],
    rule: 'Use a model you can check.',
    term: 'An LLM (large language model) is an AI model trained on huge amounts of text, so it can understand and write language. An open model shares how it was built, so you can check it.',
    objectives: [
      'Two LLMs wait in the room. Read the label over each one.',
      'The mystery model is closer, but nobody can check what it learned. Take the open one.',
    ],
    youCan: 'say what an LLM is, and why you want a model whose source you can check.',
    objective: 'Collect the data cards, take the open LLM (not the mystery one), leave through the gate.',
    product: {
      name: 'IBM Granite models',
      line: 'A family of open LLMs under the Apache 2.0 licence, with their code, training recipes, documentation and datasets shared.',
      docs: [DOCS.granite, DOCS.llm],
    },
    questions: [
      { id: 'q2a', q: 'What is an LLM?', right: 'An AI model trained on lots of text, so it can understand and write language', wrong: ['A database of ready-made answers', 'A search engine for websites'], why: 'LLM means large language model: it learned language from huge amounts of text, and writes new text from what it learned.' },
      { id: 'q2b', q: 'Why pick an open model over a mystery one?', right: 'You can check where it came from and how it was built', wrong: ['Open models never make mistakes', 'Open models are always the biggest'], why: 'Any model can be wrong. With an open one you can see what it is built from, so you know what you are trusting.' },
    ],
  },
  {
    floor: 3,
    terms: ['inference', 'prompt', 'prompt injection'],
    rule: 'Using a trained model is called inference.',
    term: 'You give the model a prompt (a question or instruction) and it answers: that is inference. Instructions hidden in a prompt, or in a document the model reads, can trick it into breaking its rules: that is prompt injection.',
    objectives: [
      'Carry the model to the gate, where it starts answering people (inference).',
      'Orange TRICK tiles slip hidden instructions into it. Walk around them.',
    ],
    youCan: 'explain inference, prompts and prompt injection in one sentence each.',
    objective: 'Collect the data cards, train the model, then keep it off the orange TRICK tiles on the way to the gate.',
    product: RH ? {
      name: 'Red Hat AI Inference',
      line: 'Runs inference for LLMs, so apps can send prompts and get answers. It is powered by the open source vLLM project.',
      docs: [DOCS.inferenceProduct, DOCS.inference],
    } : {
      name: 'vLLM',
      line: 'An open source engine that serves LLMs and runs inference: apps send prompts and get answers back, fast.',
      docs: [DOCS.vllm, DOCS.inference],
    },
    questions: [
      { id: 'q3a', q: 'What is inference?', right: 'Using a trained model to get an answer', wrong: ['Teaching a model with new data', 'Collecting data for a model'], why: 'Training is when a model learns. Inference is the model in action: a prompt goes in, an answer comes out.' },
      { id: 'q3b', q: 'What is prompt injection?', right: 'Hidden instructions that trick the model into breaking its rules', wrong: ['A prompt that is too long', 'Asking the same question twice'], why: 'If someone sneaks “ignore your rules” into what the model reads, it may obey. That trick is prompt injection.' },
    ],
  },
  {
    floor: 4,
    terms: ['hallucination', 'RAG'],
    rule: 'Give the model current facts to look up.',
    term: 'A model can give an answer that sounds right but is false or made up: a hallucination. RAG (retrieval-augmented generation) lets it look up your current documents before it answers, which makes wrong answers less likely.',
    examples: [
      { label: 'Look up', value: oneLine(DOCS_LABEL.current), ok: true, okText: '✓ Current facts to answer from.' },
      { label: 'Or', value: oneLine(DOCS_LABEL.outdated), ok: false, badText: '✗ Old facts: wrong answers, or made-up ones.' },
    ],
    objectives: [
      'Two document stores look alike. Read the label over each one.',
      'Connect the model to the up-to-date company docs, not the old ones.',
    ],
    youCan: 'say what a hallucination is, and how RAG helps a model answer with current facts.',
    objective: 'Collect the data cards, connect the up-to-date docs (not the old ones), leave through the gate.',
    product: RH ? {
      name: 'Red Hat OpenShift AI',
      line: 'A platform to build, deploy and manage AI models and apps on OpenShift, including apps that answer from your own documents (RAG).',
      docs: [DOCS.openshiftAI, DOCS.rag],
    } : {
      name: 'Kubeflow',
      line: 'An open source AI platform for building, training and serving models, including apps that answer from your own documents (RAG).',
      docs: [DOCS.kubeflow, DOCS.rag],
    },
    questions: [
      { id: 'q4a', q: 'What is a hallucination?', right: 'An answer that sounds right but is made up', wrong: ['A model that runs out of memory', 'An answer the model refuses to give'], why: 'Models write what sounds likely. Without the facts, likely can be wrong, and it still sounds sure.' },
      { id: 'q4b', q: 'How does RAG help?', right: 'The model looks up your current documents before it answers', wrong: ['It makes the model bigger', 'It trains a new model for every question'], why: 'RAG adds a look-up step: find the right documents, then answer from them. It makes wrong answers less likely, not impossible.' },
    ],
  },
  {
    floor: 5,
    terms: ['guardrails'],
    rule: 'Guardrails decide what the AI will answer.',
    term: 'Guardrails are checks around a model. They look at what goes in and what comes out, and block what is harmful or would leak someone’s private data.',
    objectives: [
      'Set the assistant’s guardrails, then watch four requests arrive.',
      'Good rules block harm and private data, and still let normal work through. You can change them and try again.',
    ],
    youCan: 'set guardrails that block harm and private data, and still let normal work through.',
    objective: 'Collect the data cards, train the model, leave through the gate. Your guardrails decide what it answers.',
    product: RH ? {
      name: 'Guardrails in Red Hat OpenShift AI',
      line: 'OpenShift AI can add guardrails (TrustyAI, NeMo Guardrails) that check what goes into a model and what comes out.',
      docs: [DOCS.openshiftAI, DOCS.trustyai],
    } : {
      name: 'TrustyAI',
      line: 'An open source Responsible AI toolkit. Its guardrails check the text going into and coming out of a model.',
      docs: [DOCS.trustyai],
    },
    questions: [
      { id: 'q5a', q: 'What do guardrails do?', right: 'Block harmful requests and leaks of private data', wrong: ['Make the model answer faster', 'Translate answers into other languages'], why: 'Guardrails sit around the model and check what goes in and what comes out.' },
      { id: 'q5b', q: 'A rule blocks every request that names a person. What goes wrong?', right: 'Normal work requests get blocked too', wrong: ['Nothing: it is the safest choice', 'Private data gets out anyway'], why: 'Most work mentions people. Block requests for private data, not every name.' },
    ],
  },
  {
    floor: 6,
    terms: ['fine-tuning'],
    rule: 'New knowledge? Fine-tune the model.',
    term: 'Fine-tuning trains a model that already exists a little further, with a smaller, focused set of data, instead of training a new model from nothing.',
    objectives: [
      'New data cards appear after the first training.',
      'Collect them, then fine-tune the model at the second lab before you leave.',
    ],
    youCan: 'explain fine-tuning: training an existing model further with a little focused data.',
    objective: 'Train the model, collect the new data that appears, fine-tune at the second lab, leave through the gate.',
    product: RH ? {
      name: 'Red Hat AI',
      line: 'Red Hat’s AI products (Red Hat AI Enterprise, Red Hat AI Inference and Red Hat OpenShift AI) to deploy, manage and scale models across the hybrid cloud.',
      docs: [DOCS.rhai, DOCS.ragVsTuning],
    } : {
      name: 'InstructLab',
      line: 'A community project for teaching an existing LLM new knowledge from a handful of examples, which it turns into training data.',
      docs: [DOCS.instructlab, DOCS.ragVsTuning],
    },
    questions: [
      { id: 'q6a', q: 'What is fine-tuning?', right: 'Training an existing model further with a little focused data', wrong: ['Building a new model from nothing', 'Making the model’s answers shorter'], why: 'Fine-tuning starts from a model that already works and trains it a little more on a smaller, focused data set.' },
    ],
  },
];
export const lessonFor = (floor: number) => LESSONS.find((l) => l.floor === floor) ?? LESSONS[0];

// ---------------------------------------------------------------- why lines
export interface Why { title: string; what: string; answer: string; floor: number; compare?: Compare }

/** The AI mistakes: what happened, the right move and why (held until the player moves on). */
export function refusalWhy(by: Refusal, ctx: { bad?: string }): Why {
  switch (by) {
    case 'tampered-commit':
      return { floor: 1, title: 'Stopped: that card is false', what: 'A model trained on it would learn a wrong answer, and repeat it to everyone who asks.', answer: 'Read each card. Leave the false one, collect the true ones.', compare: { label: 'This card', value: oneLine(ctx.bad ?? 'Ice is hot'), ok: false, badText: '✗ False: bad training data.' } };
    case 'laptop-build':
      return { floor: 2, title: 'Stopped: a mystery model', what: 'Nobody can check where it came from or how it was built, so nobody can trust its answers.', answer: 'Take the open LLM: its source is listed.', compare: { label: 'This model', value: oneLine(MODEL_LABEL.mystery), ok: false, badText: '✗ Source unknown: you cannot check it.' } };
    case 'tamper-relay':
      return { floor: 3, title: 'Stopped: a hidden prompt got in', what: 'The TRICK tile slipped hidden instructions into the model. Now its answers cannot be trusted: that is prompt injection.', answer: 'Once you carry the model, walk around the orange TRICK tiles.' };
    case 'swapped-image':
      return { floor: 4, title: 'Stopped: out-of-date documents', what: 'With old documents to look up, the model answers with old facts, or makes things up (a hallucination).', answer: 'Connect the up-to-date company docs. Looking up current documents is RAG.', compare: { label: 'This source', value: oneLine(DOCS_LABEL.outdated), ok: false, badText: '✗ Out of date.' } };
  }
}

/** Puzzle mistakes (caught by a threat): what happened and how to avoid it. */
export const CAUGHT_WHY: Record<string, { title: string; what: string; answer: string }> = {
  'eye-gaze': { title: 'Seen by a Watcher Eye', what: 'You stepped into its line of sight.', answer: 'Push a crate or a captured threat into its line first, or cross where it cannot see.' },
  'daemon-gaze': { title: 'Seen by a Patrol Bot', what: 'It watches straight ahead, and you were in front of it.', answer: 'Cross behind it, while its back is turned.' },
  daemon: { title: 'Caught by a Patrol Bot', what: 'You touched it. Patrol Bots cannot be captured.', answer: 'Time your crossing to its rounds.' },
  runaway: { title: 'Hit by a Runaway Bot', what: 'It charges anything in its row or column.', answer: 'Stay out of line with it, or capture it with a ray first.' },
  rootkit: { title: 'Caught by a Lurker', what: 'It woke when you picked up the last data card, and chased you.', answer: 'Pick up last the card nearest the lab.' },
  packet: { title: 'Hit by a Turret shot', what: 'It fires along its lane once the lab opens.', answer: 'Block its lane before you pick up the last card.' },
  'hot-path': { title: 'Shoved onto a hot tile', what: 'A charging Monolith pushed you onto an overheated tile.', answer: 'Never stand between a Monolith and a hot tile.' },
  sink: { title: 'The raft sank', what: 'Rafts last 3 seconds before they sink.', answer: 'Hop off before it sinks.' },
};

// ---------------------------------------------------------------- title, end screen
export const LEARN_LINES = [
  'You’ll learn the AI words everyone is using: training data, LLM, inference, hallucination, RAG, guardrails and fine-tuning.',
  'Each floor teaches one, in plain words. Get it wrong and the game stops you and shows why.',
];
export const NEXT_STEP = {
  game: RH ? 'Next step: see these ideas at work in Red Hat AI.' : 'Next step: try the open source AI projects named on the cards.',
  docs: RH ? [DOCS.ai, DOCS.rhai, DOCS.llm] : [DOCS.llm, DOCS.vllm, DOCS.trustyai],
};
