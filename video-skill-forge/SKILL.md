---
name: video-skill-forge
description: Turn a YouTube tutorial (or any video) into a new Claude Code skill by watching it. Combines a video-watching plugin's frame+transcript timeline with Gemini's native YouTube understanding, reconciles the two into one confirmed/single-source/conflict timeline, then hands the result to skill-creator to generate the actual agent. Use when the user shares a YouTube link and asks to "turn this into a skill", "build an agent from this video", "learn this workflow from a tutorial", or "extract what this creator is doing into something I can reuse".
metadata:
  version: "0.1.0"
  date: "2026-08-26"
---

# video-skill-forge

Watching one video and guessing at what it teaches produces a shallow skill. This workflow cross-checks two independent readings of the video — a plugin that shows you real frames and a real transcript, and Gemini's own native YouTube understanding — before writing anything down, so the resulting Claude Code skill is grounded in what the video actually shows and says, not a paraphrase of the title.

## Prerequisites (one-time setup)

1. **Install a video-watching plugin.** This skill doesn't download or decode video itself — it needs a plugin that already gives Claude timestamped frames and a timestamped transcript. Pick one:
   - [`bradautomates/claude-video`](https://github.com/bradautomates/claude-video) — the original, broadest site support (`yt-dlp`), `/watch` command.
   - [`alexlarcheveque/claude-watch`](https://github.com/alexlarcheveque/claude-watch) — tuned for creators reverse-engineering hooks/retention beats. Best fit if the source video is itself a social-media growth tutorial.
   - [`HUANGCHIHHUNGLeo/claude-real-video`](https://github.com/HUANGCHIHHUNGLeo/claude-real-video) — emits `frames.json` + `transcript.json` + a manifest, easiest to script against.

   Any of these work; this skill only assumes you end up with (a) a timestamped transcript and (b) frame images you can view, for the video in question.

2. **Get a free Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey) and export it:
   ```bash
   export GEMINI_API_KEY="..."
   ```

3. Confirm `skill-creator` is available (it ships with Claude Code) — this skill hands its output to `skill-creator` in the last step rather than writing skill scaffolding itself.

## Workflow

### 1. Ingest — watch the video

Run the installed plugin's command on the video URL (e.g. `/watch <url>`, or whatever the plugin you chose exposes). Read the transcript it produces and view the extracted frames directly — you are the one interpreting what's on screen, the plugin just gets you the raw material.

Treat the two outputs as separate evidence streams until the reconcile step:
- **Frames** = what was visually shown.
- **Transcript** = what was spoken.

### 2. Cross-check — ask Gemini independently

Run the bundled script to get a second, independent breakdown of the same video, straight from the URL (Gemini ingests YouTube links natively, without going through the plugin's frames/transcript at all):

```bash
node scripts/gemini-cross-check.mjs --url "<youtube-url>" --out gemini-timeline.json
```

This writes a JSON array of beats (`timestamp`, `onScreen`, `spoken`, `changedSinceLast`) to `gemini-timeline.json`. It fails loudly (clear stderr message, nonzero exit) on a missing API key, an unfetchable video, or a response Gemini didn't return as parseable JSON — don't guess at the output if it errors, read the message and retry.

### 3. Reconcile — merge into one timeline

Copy `templates/agent-spec.template.md` to a working file (e.g. `agent-spec.md`). Fill in the **Timeline** table one beat at a time:

- For each beat, compare your own frame/transcript reading (step 1) against the matching entry in `gemini-timeline.json` (match by nearest timestamp, ±5s tolerance).
- Label each row:
  - **confirmed** — plugin and Gemini agree on what happened at that beat.
  - **single-source** — only one side captured that beat (e.g. Gemini summarized past it, or the plugin didn't extract a frame there).
  - **conflict** — both sides have something for that beat and they disagree.
- Only go back and manually re-examine **conflict** rows (re-view the frame, re-read the transcript slice, or re-read Gemini's text) — confirmed and single-source rows don't need a second look.

### 4. Extract the top 3 highest-value observations

From the reconciled timeline, pick the **3 highest-value observations** — the beats that most define what makes this workflow/technique work — and list them with timestamps in the template's **Top Observations** section. This is what actually drives the skill spec below; the full timeline is supporting evidence, not the deliverable.

### 5. Fill in the Agent Spec section

Still in `agent-spec.md`, complete the **Agent Spec** section: proposed skill name, one-line description, trigger phrases, and the capability/workflow steps this skill should encode (derived from the top observations, not the raw transcript).

### 6. Hand off to skill-creator

Invoke the `skill-creator` skill and give it the completed `agent-spec.md` as the input to build from. Review what it generates against your top 3 observations before treating the new skill as done.

## Shortcut

For a quick, lower-rigor pass — e.g. exploring whether a video is even worth building a skill from — you can skip straight to sharing the video link in chat and asking Claude to scaffold a skill directly. Reserve the full ingest → cross-check → reconcile pipeline above for videos you actually intend to turn into something you'll reuse.
