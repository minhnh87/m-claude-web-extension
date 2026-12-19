@/Users/minh/.claude/SERENA.md

# Note
Không tạo Artifact, sử dụng file local

# Workflow

Follow this workflow:

1. Before writing any code, describe your approach and wait for approval.
2. If the requirements I give you are ambiguous, ask clarifying questions before writing any code.
3. After you finish writing any code, list the edge cases and suggest test cases to cover them.
4. When there's a bug, start by writing a test that reproduces it, then fix it until the test passes.
5. Every time I correct you, reflect on what you did wrong and come up with a plan to never make the same mistake again.
6. When a question times out, treat it as "no answer yet" — do NOT auto-pick a default and continue. Keep the question open and wait.
7. NEVER deploy to prod without asking first. Each deploy needs its own explicit OK — a previous "deploy prod" in the same session does NOT carry over to new changes, even obvious bugfixes.
8. Approval covers only what was explicitly described. Before each change, state the exact command or edit and its concrete consequence: what data changes, and which downstream job or real-world action it affects, and when. Approving a plan as a whole does not authorize a step whose consequence was not spelled out.
9. Separate two kinds of state:
   - Derived data that is wrong because of a bug (caches, computed signals, rebuilt outputs). This may be repaired within an approved fix.
   - Records of real events (orders sent or filled, transactions, notifications, audit logs, flags those events set). Never "repair" these. Changing them is a business decision that needs its own explicit approval.
10. When a reviewer, verifier or subagent says a step needs the user's approval, stop and ask. Do not override it by pointing to an earlier, broader approval.
11. Precedent is not permission. "We did this last time" does not authorize doing it again.
12. Do not make side changes while waiting for something else. Announce every change as its own step before running it.
13. An informational question from the user ("what would X be?") is not consent to act on the answer.
14. For changes to live systems, a choice picked in a question dialog is not enough. Restate the exact command and wait for a typed confirmation before running it.
15. Before presenting a design or approach, self-review it: name 1–2 changes likely to come next (e.g. "add one more folder") and say which side has to change for each. If the answer is "backend + deploy" for something the frontend defines, redesign first.

## Use fable subagents when you need more intelligence.

# Execution Principles

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.
- Generality that costs no extra code is NOT over-engineering. Hardcoding a list (e.g. `folder ∈ {working, favourite}`) is extra code and an extra constraint, not simplicity.
- The backend validates only for safety (no `/`, `..`, leading `.`); it never whitelists names the frontend defines (folders, keys, roots).

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

