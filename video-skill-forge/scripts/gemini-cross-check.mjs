#!/usr/bin/env node
// Asks Gemini for an independent, timestamped breakdown of a YouTube video,
// using Gemini's native YouTube URL ingestion (no download/frame-extraction
// of our own — that's the plugin's job in step 1 of the video-skill-forge
// workflow). Zero runtime dependencies: only Node's built-in fetch.

const DEFAULT_MODEL = 'gemini-2.5-flash';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

const PROMPT = `You are watching this YouTube video directly. Break it into short beats (roughly every 5-15 seconds, or whenever something notable changes) from start to end.

Return ONLY a JSON array, no prose, no markdown fences. Each element:
{
  "timestamp": <number of seconds from the start of the video>,
  "onScreen": "<what is visually shown at this beat>",
  "spoken": "<what is said at this beat, or empty string if nothing is spoken>",
  "changedSinceLast": "<what changed since the previous beat, or empty string for the first beat>"
}

Cover the whole video. Be concrete and specific (name on-screen text, UI elements, actions taken), not generic.`;

function parseArgs(argv) {
  const args = { model: DEFAULT_MODEL, out: null, url: null };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--url') args.url = argv[++i];
    else if (arg === '--model') args.model = argv[++i];
    else if (arg === '--out') args.out = argv[++i];
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

// Exported for tests. Gemini is asked to return raw JSON, but models
// sometimes wrap it in prose or ```json fences anyway — handle both.
export function extractJsonArray(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through to more forgiving extraction
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // fall through
    }
  }

  const start = trimmed.indexOf('[');
  const end = trimmed.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      // fall through
    }
  }

  throw new Error(
    `Could not extract a JSON array from Gemini's response. Raw response:\n${text}`
  );
}

export function validateBeats(beats) {
  if (!Array.isArray(beats)) {
    throw new Error(`Expected a JSON array of beats, got: ${typeof beats}`);
  }
  for (const [i, beat] of beats.entries()) {
    if (typeof beat !== 'object' || beat === null) {
      throw new Error(`Beat ${i} is not an object: ${JSON.stringify(beat)}`);
    }
    if (typeof beat.timestamp !== 'number') {
      throw new Error(
        `Beat ${i} has a non-numeric timestamp: ${JSON.stringify(beat)}`
      );
    }
  }
  return beats;
}

async function callGemini({ url, model, apiKey }) {
  const endpoint = `${API_BASE}/${model}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ fileData: { fileUri: url } }, { text: PROMPT }],
        },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '<no body>');
    throw new Error(
      `Gemini API request failed (${response.status} ${response.statusText}): ${body}`
    );
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') {
    throw new Error(
      `Unexpected Gemini response shape (no candidates[0].content.parts[0].text): ${JSON.stringify(data)}`
    );
  }
  return text;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || !args.url) {
    console.log(
      'Usage: node gemini-cross-check.mjs --url <youtube-url> [--model gemini-2.5-flash] [--out timeline.json]'
    );
    process.exit(args.help ? 0 : 1);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error(
      'GEMINI_API_KEY is not set. Get a free key from https://aistudio.google.com/apikey and `export GEMINI_API_KEY=...`.'
    );
    process.exit(1);
  }

  const text = await callGemini({ url: args.url, model: args.model, apiKey });
  const beats = validateBeats(extractJsonArray(text));
  const output = JSON.stringify(beats, null, 2);

  if (args.out) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(args.out, output + '\n', 'utf8');
    console.error(`Wrote ${beats.length} beats to ${args.out}`);
  } else {
    console.log(output);
  }
}

// Only run when executed directly, so tests can import the pure helpers above.
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
