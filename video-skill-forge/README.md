# video-skill-forge

Turn a YouTube video into a new Claude Code skill by watching it — with a cross-check step so the resulting skill is grounded in what the video actually shows and says, not a guess from the title.

This is a Claude Code skill (see `SKILL.md`), not a standalone app: install it in your skills directory and invoke it from Claude Code chat. It's independent of the `ego-browser` skill/harness that lives elsewhere in this repo — no shared code or runtime.

## How it works

1. **Ingest** — a video-watching plugin (you install one, see below) extracts a timestamped transcript and frames from the video. Claude reads the transcript and views the frames directly.
2. **Cross-check** — `scripts/gemini-cross-check.mjs` asks Gemini for an independent, timestamped breakdown of the same video, straight from the URL (Gemini ingests YouTube links natively).
3. **Reconcile** — the two readings are merged into one timeline (`templates/agent-spec.template.md`), with every beat labeled `confirmed`, `single-source`, or `conflict`. Only conflicts get manually re-examined.
4. **Spec** — the 3 highest-value observations and an agent spec (name, description, triggers, capabilities) are written out.
5. **Build** — the completed spec is handed to Claude Code's built-in `skill-creator` skill, which generates the actual skill.

Full step-by-step instructions live in `SKILL.md` — that's what Claude follows when you invoke this skill.

## Setup

1. Install one video-watching plugin (pick one, they're interchangeable for this workflow):
   - [`bradautomates/claude-video`](https://github.com/bradautomates/claude-video)
   - [`alexlarcheveque/claude-watch`](https://github.com/alexlarcheveque/claude-watch) (tuned for short-form/social content — hooks, retention beats)
   - [`HUANGCHIHHUNGLeo/claude-real-video`](https://github.com/HUANGCHIHHUNGLeo/claude-real-video)
2. Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```bash
   export GEMINI_API_KEY="..."
   ```
3. No install step for this skill itself beyond having it in your skills path — `scripts/gemini-cross-check.mjs` has zero runtime dependencies (Node 18+ built-in `fetch` only).

## Usage

In Claude Code chat:

```
/video-skill-forge https://www.youtube.com/watch?v=...
```

Or run the cross-check script directly:

```bash
node scripts/gemini-cross-check.mjs --url "https://www.youtube.com/watch?v=..." --out gemini-timeline.json
```

```
Usage: node gemini-cross-check.mjs --url <youtube-url> [--model gemini-2.5-flash] [--out timeline.json]
```

## Testing

```bash
node --test scripts/*.test.mjs
```

Tests cover the pure parsing/validation helpers (`extractJsonArray`, `validateBeats`) with no network calls.

## License

MIT, same as the rest of this repository.
