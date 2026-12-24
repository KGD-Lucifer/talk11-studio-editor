# Stage 1 - Audio cleaning test samples

## Samples

- `jfk.wav`: clear English speech; used to verify speech survives filtering.
- `CantinaBand60.wav`: music/noise-heavy sample; used to check the cleaner does not crash and produces a valid 16 kHz mono WAV.

## Run

```powershell
python -m unittest tests.test_talk11_ai_engine
```

The Stage 1 tests verify:

- `light` cleaning creates a valid output larger than 1 KB.
- `off` mode copies the source byte-for-byte.
- Existing transcription and language behavior remain unchanged.

The original video files are not modified. Cleaned audio is temporary and removed after transcription.

## Strong voice separation

The `strong` preset uses Demucs `htdemucs --two-stems=vocals`, then FFmpeg dialogue
enhancement and loudness normalization. The Demucs model may download on first use.
The engine falls back to FFmpeg-only filtering if neural separation fails.
