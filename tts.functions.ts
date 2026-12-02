import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Returns base64 MP3 from ElevenLabs, or an error the browser falls back on.
export const speakText = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ text: z.string().min(1).max(2000) }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env["ELEVENLABS_API_KEY"];
    if (!key) return { audio: null, error: "not-configured" };
    try {
      const res = await fetch(
        "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL?output_format=mp3_44100_128",
        {
          method: "POST",
          headers: { "xi-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({ text: data.text, model_id: "eleven_turbo_v2_5" }),
        },
      );
      if (!res.ok) {
        console.error(`ElevenLabs TTS failed [${res.status}]: ${await res.text()}`);
        return { audio: null, error: "unavailable" };
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { audio: btoa(bin), error: null };
    } catch (e) {
      console.error("ElevenLabs TTS error", e);
      return { audio: null, error: "unavailable" };
    }
  });
