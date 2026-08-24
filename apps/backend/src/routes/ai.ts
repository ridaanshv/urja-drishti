import { FastifyInstance } from "fastify";
import { GoogleGenAI } from "@google/genai";

export async function aiRoutes(fastify: FastifyInstance) {
  const apiKey = process.env.GEMINI_API_KEY;
  const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

  // POST /api/ai/companion-assist — Generate on-site Lineman Companion AI guidance
  fastify.post("/api/ai/companion-assist", async (request, reply) => {
    const {
      device_id,
      name,
      substation,
      thi_score,
      fault_code,
      fault_label,
      delta_t_celsius,
      h3_ratio,
      h5_ratio,
      user_query,
    } = request.body as {
      device_id: number;
      name?: string;
      substation?: string;
      thi_score: number;
      fault_code: number;
      fault_label?: string;
      delta_t_celsius: number;
      h3_ratio: number;
      h5_ratio: number;
      user_query?: string;
    };

    if (!ai) {
      return {
        success: true,
        source: "fallback",
        diagnosis: {
          fault_root_cause: `Acoustic resonance at harmonic frequencies (${fault_label || "Unknown Fault"}).`,
          safety_protocol: [
            "1. Disconnect and lock out 11kV AB switch.",
            "2. Ground transformer terminals using discharge earth rod.",
            "3. Verify zero voltage with contactless induction wand before touching.",
          ],
          corrective_sop: [
            "Inspect mechanical core clamps and torque to 45 N·m.",
            "Sample transformer oil for dielectric BDV test (>30kV standard).",
            "Perform hot-swap if insulation resistance is <50 MΩ.",
          ],
          hindi_voice_briefing: `सावधान लाइनमैन। ट्रांसफार्मर ${name || device_id} में ${fault_label || "फॉल्ट"} पाया गया है। पहले 11kV स्विच आइसोलेट करें और अर्थिंग लगाएं।`,
          english_voice_briefing: `Priority Alert for Lineman. Transformer ${name || device_id} has detected ${fault_label || "a critical fault"}. Isolate 11kV AB switch before servicing.`,
        },
      };
    }

    try {
      const prompt = `
You are the Urja-Drishti Lineman Companion AI, created with Google AI Studio.
You assist Indian Discom electrical linemen servicing 11kV / 415V distribution transformers on-site.

Current Transformer Telemetry & Diagnostic State:
- Transformer Identifier: ${name || `DTR-${device_id}`} (Substation: ${substation || "Delhi NCR Grid"})
- Transformer Health Index (THI): ${thi_score}% (${thi_score < 45 ? "CRITICAL OUTAGE RISK" : thi_score < 70 ? "WARNING" : "HEALTHY"})
- Infrasonic / Ultrasonic Fault: ${fault_label || "Detected Anomaly"} (Fault Code: 0x${fault_code.toString(16).toUpperCase()})
- Harmonic Ratios: H3 (300Hz Core Looseness) = ${h3_ratio.toFixed(3)}, H5 (500Hz Winding Inter-turn) = ${h5_ratio.toFixed(3)}
- Temperature Rise (ΔT): ${delta_t_celsius.toFixed(1)}°C above ambient
${user_query ? `- Lineman's On-Site Question: "${user_query}"` : ""}

Respond in JSON format with the following fields:
{
  "summary": "Short 1-sentence diagnostic summary",
  "fault_root_cause": "Precise mechanical/electrical explanation of the fault physics",
  "safety_protocol": ["Step 1 safety", "Step 2 safety", "Step 3 safety"],
  "corrective_sop": ["Step 1 repair", "Step 2 repair", "Step 3 repair", "Step 4 repair"],
  "hindi_voice_briefing": "Conversational, clear Hindi/Hinglish spoken briefing for the lineman on radio/speaker",
  "english_voice_briefing": "Direct English spoken voice briefing for the lineman"
}
Only output valid JSON.
`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        },
      });

      const responseText = response.text || "{}";
      const parsed = JSON.parse(responseText);

      return {
        success: true,
        source: "google-ai-studio",
        diagnosis: parsed,
      };
    } catch (err: any) {
      fastify.log.error({ err }, "Gemini AI generation error");
      return {
        success: true,
        source: "fallback",
        diagnosis: {
          summary: `${fault_label || "Fault"} detected on ${name || device_id}`,
          fault_root_cause: `Harmonic resonance indicated by H3 (${h3_ratio}) and H5 (${h5_ratio}).`,
          safety_protocol: [
            "1. Disconnect and lock out 11kV AB switch.",
            "2. Ground transformer terminals using discharge earth rod.",
            "3. Wear 15kV rated dielectric safety gloves and boots.",
          ],
          corrective_sop: [
            "Check structural tank clamping bolts.",
            "Measure oil level and dielectric strength.",
            "Scan replacement QR code to bind new DTR if required.",
          ],
          hindi_voice_briefing: `सावधान लाइनमैन। ट्रांसफार्मर ${name || device_id} का हेल्थ स्कोर ${thi_score}% है। काम शुरू करने से पहले आइसोलेशन चेक करें।`,
          english_voice_briefing: `Alert for Lineman. Transformer ${name || device_id} THI is at ${thi_score} percent with ${fault_label}. Follow SOP checklist.`,
        },
      };
    }
  });
}
