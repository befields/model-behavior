# Facts and sources

Every technical line the player reads is in `src/content/learning.ts` (floor rules, floor cards, "What the real tool does" cards, check questions, why cards, end screen), `src/content/cards.ts` (data cards and lab labels), `src/content/policy.ts` (the floor 5 guardrails) and `src/content/content.ts` (tips and floor names). Each claim below was checked on 2026-12-16 against the official page linked next to it. Those pages were fetched by a script, not read in a browser, so open each one in a browser again before a pull request and update the date here. Rows marked "paraphrase" have no exact quote yet. If a line changes, check it again and update its source and date.

The Red Hat edition names Red Hat products. The general edition (`OPEN_EDITION`) names upstream open source projects instead and shows no Red Hat product name in any learning card.

## The AI terms each floor teaches

| # | Claim in the game | Where | Source (checked 2026-12-16) | Supporting line |
| --- | --- | --- | --- | --- |
| 1 | An AI model learns patterns from examples, its training data. Wrong data teaches wrong answers. | Floor 1 rule, card, q1a, q1b, false-card why | https://www.redhat.com/en/topics/ai | Paraphrase: models are trained on data and learn patterns from it. |
| 2 | An LLM is an AI model trained on huge amounts of text, so it can understand and write language. | Floor 2 card, q2a | https://www.redhat.com/en/topics/ai/what-are-large-language-models | LLMs "understand and generate human language". |
| 3 | An open model shares how it was built, so you can check it. | Floor 2 rule, card, q2b, mystery-model why | https://www.ibm.com/granite | Granite shares "models, code, training recipes, documentation, and datasets". |
| 4 | Inference is using a trained model: a prompt goes in, an answer comes out. | Floor 3 rule, card, q3a | https://www.redhat.com/en/topics/ai/what-is-ai-inference | Inference is "the AI model in action". |
| 5 | Prompt injection: instructions hidden in a prompt, or in content the model reads, trick it into breaking its rules. | Floor 3 card, q3b, TRICK-tile why | https://www.redhat.com/en/blog/ai-security-defending-against-prompt-injection-and-unsafe-actions | Paraphrase: instructions hidden in user input or in retrieved content. |
| 6 | A hallucination is an answer that sounds right but is false or made up. | Floor 4 card, q4a | https://www.redhat.com/en/topics/ai/what-is-retrieval-augmented-generation | Paraphrase; check the wording on this page. Red Hat has no separate hallucination topic page (a 404 when checked). |
| 7 | RAG lets a model look up current documents before it answers. That makes wrong answers less likely, not impossible. | Floor 4 rule, card, q4b, old-docs why | https://www.redhat.com/en/topics/ai/what-is-retrieval-augmented-generation and https://www.redhat.com/en/topics/ai/rag-vs-fine-tuning | RAG "reduces" wrong information. The game never says it prevents it. |
| 8 | Guardrails check what goes into a model and what comes out, and block harmful requests and private-data leaks. | Floor 5 rule, card, q5a, q5b, guardrails screen | https://www.redhat.com/en/products/ai/openshift-ai and https://trustyai.org/docs/main/main | The OpenShift AI page names guardrails (TrustyAI, NeMo Guardrails). |
| 9 | Fine-tuning trains an existing model further with a smaller, focused data set, instead of training a new one. | Floor 6 rule, card, q6a, "New data arrived" card | https://www.redhat.com/en/topics/ai/rag-vs-fine-tuning | Fine-tuning is "training a pretrained model further with a smaller, more targeted data set". |

## The "What the real tool does" cards

| Floor | Red Hat edition | General edition | Source (checked 2026-12-16) | Supporting line |
| --- | --- | --- | --- | --- |
| 1 | InstructLab | InstructLab | https://www.redhat.com/en/topics/ai/what-is-instructlab and https://github.com/instructlab | Generates training data from a small set of examples written by people. Most InstructLab repositories are now archived (the work continues in sdg_hub and training_hub), so the card calls it a community project, never "active" or "new". |
| 2 | IBM Granite models | IBM Granite models | https://www.ibm.com/granite | "Released under the permissive Apache 2.0 license". |
| 3 | Red Hat AI Inference | vLLM | https://www.redhat.com/en/products/ai/inference-server and https://vllm.ai | Red Hat AI Inference is powered by vLLM (and llm-d). RHEL AI is "no longer available for new customers", so the game does not name it. |
| 4 | Red Hat OpenShift AI | Kubeflow | https://www.redhat.com/en/products/ai/openshift-ai and https://www.kubeflow.org | Kubeflow calls itself "The Open Source AI Platform". Open Data Hub was not checked, so the general edition names Kubeflow. |
| 5 | Guardrails in Red Hat OpenShift AI (TrustyAI, NeMo Guardrails) | TrustyAI | https://www.redhat.com/en/products/ai/openshift-ai and https://trustyai.org/docs/main/main | TrustyAI is "an open source Responsible AI toolkit supported by Red Hat and IBM". |
| 6 | Red Hat AI (Red Hat AI Enterprise, Red Hat AI Inference, Red Hat OpenShift AI) | InstructLab | https://www.redhat.com/en/products/ai | The products page lists these three. |

Versions seen on 2026-12-16 (not shown in the game): Red Hat AI 3.6, vLLM v0.35.0, Granite 4.2.

## Tips

Every tip in `content.ts` explains a game mechanic (data cards, labs, the gate, TRICK tiles, threats, powers) and makes no claim about any product. The threat names (Watcher Eye, Patrol Bot, Clockwork Bot, Stuck Process, Monolith, Runaway Bot, Lurker, Turret) are the game's own.

## Simplifications (on purpose)

- **Data cards are tiny facts anyone can check** ("Ice is cold"). Real training data is millions of examples; one false card ("Ice is hot") stands for bad data in a data set.
- **The lab** stands for training. Walking into it trains the model on the cards you collected.
- **The mystery model** on floor 2 is refused because you cannot check its source. Real teams can still choose a closed model; the game's rule is "use a model you can check".
- **TRICK tiles** stand for prompt injection: carrying the model across one means hidden instructions got in. Real injection arrives as text, not by walking.
- **Old docs** on floor 4: answering from out-of-date documents gives a wrong answer that sounds right. Real hallucinations can also happen with no documents at all.
- **Floor 5 guardrails** are four simple switches. The right setting (block private data, block harm, answer long requests, check inside requests too) is the game's judgment, not a setting from any product.
- **Fine-tuning** on the final floor: new data cards appear after the first training, and you train again at the second lab.

## Rules

The puzzle mechanics (see `docs/rules.md`) are the game's own. The false card, the mystery model, the TRICK tiles, the old docs and the guardrails screen each refuse a player who ignores that floor's rule. `tests/learning-test.ts` checks that.
