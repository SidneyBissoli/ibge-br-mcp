/**
 * Answer eval runner (layer 4b; questions in `answers.ts`).
 *
 *   npm run eval:answers                                     # production
 *   npm run eval:answers -- --url http://localhost:8787/mcp
 *   npm run eval:answers -- --only a-vizinhos a-pesquisas
 *
 * The runner lives in `@sbissoli/mcp-evals/answers`: each question is one `claude -p` session that
 * sees ONLY this server, on the logged-in CLI's SUBSCRIPTION (the runner removes ANTHROPIC_API_KEY /
 * ANTHROPIC_AUTH_TOKEN from the child's environment). A partial run (`--only`) appends to the day's
 * report (`evals/results/answers-<date>.md`). Exit 1 when any question fails.
 */

import { passed, runAnswerEval } from "@sbissoli/mcp-evals/answers";
import { ANSWER_QUESTIONS } from "./answers.js";

const { outcomes, file } = await runAnswerEval({
  server: "ibge",
  defaultUrl: "https://ibge.sidneybissoli.com/mcp",
  questions: ANSWER_QUESTIONS,
});
const falhas = outcomes.filter((o) => !passed(o)).length;
console.log(`\n${outcomes.length - falhas}/${outcomes.length} passaram — ${file}`);
process.exit(falhas > 0 ? 1 : 0);
