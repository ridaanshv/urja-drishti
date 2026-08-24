"use client";

import { useState, useEffect } from "react";
import { DelhiTransformer, LINEMAN_UNITS } from "../data/delhiTransformers";
import { GoogleGenAI } from "@google/genai";
import {
  Smartphone,
  Volume2,
  VolumeX,
  Navigation,
  CheckSquare,
  QrCode,
  CheckCircle2,
  AlertTriangle,
  X,
  Radio,
  Clock,
  ShieldCheck,
  Sparkles,
  Send,
  Loader2,
  Languages,
} from "lucide-react";

interface LinemanCompanionModalProps {
  isOpen: boolean;
  onClose: () => void;
  dispatchedDtr: DelhiTransformer | null;
  onResolveDispatch?: (dtrId: number) => void;
}

const GEMINI_KEY = process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";

export default function LinemanCompanionModal({
  isOpen,
  onClose,
  dispatchedDtr,
  onResolveDispatch,
}: LinemanCompanionModalProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeTab, setActiveTab] = useState<"briefing" | "sop" | "chat" | "qr">("briefing");
  const [voiceLang, setVoiceLang] = useState<"en" | "hi">("en");
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [qrScanned, setQrScanned] = useState(false);
  const [assignedLineman] = useState(LINEMAN_UNITS[0]);

  // Gemini AI State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDiagnosis, setAiDiagnosis] = useState<{
    summary?: string;
    fault_root_cause?: string;
    safety_protocol?: string[];
    corrective_sop?: string[];
    hindi_voice_briefing?: string;
    english_voice_briefing?: string;
  } | null>(null);

  // Lineman Chat Co-Pilot State
  const [chatMessages, setChatMessages] = useState<Array<{ sender: "lineman" | "gemini"; text: string }>>([
    {
      sender: "gemini",
      text: "Namaste! I am your Urja-Drishti Gemini Field Assistant. Ask me anything about DTR diagnostics, torque limits, or safety protocols.",
    },
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Speech synthesis
  const speakText = (text: string, lang: "en" | "hi" = "en") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Fetch Gemini AI Diagnosis whenever a DTR is opened
  useEffect(() => {
    if (!isOpen || !dispatchedDtr) return;

    setCompletedSteps([]);
    setQrScanned(false);

    const fetchGeminiDiagnosis = async () => {
      setAiLoading(true);
      try {
        const ai = new GoogleGenAI({ apiKey: GEMINI_KEY });
        const prompt = `
You are the Urja-Drishti Lineman Companion AI, created with Google AI Studio.
Provide field assistance for an electrical lineman at transformer ${dispatchedDtr.name}.

Telemetry:
- Name: ${dispatchedDtr.name} (${dispatchedDtr.substation})
- THI Health Score: ${dispatchedDtr.thi_score}%
- Fault: ${dispatchedDtr.fault_label} (Code: 0x${dispatchedDtr.fault_code.toString(16).toUpperCase()})
- Harmonic Ratios: H3=${dispatchedDtr.h3_ratio.toFixed(2)}, H5=${dispatchedDtr.h5_ratio.toFixed(2)}
- Temperature Delta: ${dispatchedDtr.delta_t_celsius.toFixed(1)}°C

Output valid JSON only with this structure:
{
  "summary": "1-sentence summary",
  "fault_root_cause": "Explanation of mechanical/electrical fault physics",
  "safety_protocol": ["Safety step 1", "Safety step 2", "Safety step 3"],
  "corrective_sop": ["Repair step 1", "Repair step 2", "Repair step 3", "Repair step 4"],
  "hindi_voice_briefing": "Conversational Hindi/Hinglish spoken radio briefing for lineman",
  "english_voice_briefing": "Direct English spoken radio briefing for lineman"
}
`;
        const res = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
          },
        });

        const parsed = JSON.parse(res.text || "{}");
        setAiDiagnosis(parsed);

        // Auto speak briefing
        const initialVoiceText =
          voiceLang === "hi" && parsed.hindi_voice_briefing
            ? parsed.hindi_voice_briefing
            : parsed.english_voice_briefing ||
              `Priority Dispatch Alert for Lineman ${assignedLineman.name}. Location: ${dispatchedDtr.name}. Fault: ${dispatchedDtr.fault_label}. THI is ${dispatchedDtr.thi_score} percent.`;
        speakText(initialVoiceText, voiceLang);
      } catch (err) {
        console.warn("Gemini fetch fallback:", err);
        setAiDiagnosis({
          summary: `${dispatchedDtr.fault_label} on ${dispatchedDtr.name}`,
          fault_root_cause: `Acoustic resonance at ${dispatchedDtr.fault_label}`,
          safety_protocol: [
            "1. Disconnect and lock out 11kV AB switch.",
            "2. Ground transformer terminals with discharge earth rod.",
            "3. Verify zero voltage using contactless wand.",
          ],
          corrective_sop: [
            "Inspect core clamping bolts and torque to 45 N·m.",
            "Check oil dielectric breakdown voltage (BDV).",
            "Perform hot-swap if insulation resistance <50 MΩ.",
          ],
          hindi_voice_briefing: `सावधान लाइनमैन ${assignedLineman.name}। ट्रांसफार्मर ${dispatchedDtr.name} में ${dispatchedDtr.fault_label} डिटेक्ट हुआ है। पहले 11kV स्विच आइसोलेट करें।`,
          english_voice_briefing: `Priority Alert for Lineman ${assignedLineman.name}. Transformer ${dispatchedDtr.name} has detected ${dispatchedDtr.fault_label}. Isolate 11kV AB switch.`,
        });
      } finally {
        setAiLoading(false);
      }
    };

    fetchGeminiDiagnosis();

    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen, dispatchedDtr]);

  // Handle Lineman Chat Query with Gemini
  const handleSendChat = async () => {
    if (!inputQuery.trim() || chatLoading || !dispatchedDtr) return;

    const query = inputQuery.trim();
    setInputQuery("");
    setChatMessages((prev) => [...prev, { sender: "lineman", text: query }]);
    setChatLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: GEMINI_KEY });
      const prompt = `
You are the Urja-Drishti Field Lineman Assistant on-site at ${dispatchedDtr.name} (${dispatchedDtr.substation}).
- THI: ${dispatchedDtr.thi_score}%
- Fault: ${dispatchedDtr.fault_label}
- Temperature Rise: ${dispatchedDtr.delta_t_celsius}°C

The lineman asks: "${query}"

Provide a concise, practical, safety-first 2-sentence response formatted for quick reading on a phone screen.
`;
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const reply = res.text || "Ensure 11kV switch is isolated before proceeding.";
      setChatMessages((prev) => [...prev, { sender: "gemini", text: reply }]);
      speakText(reply, voiceLang);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: "gemini",
          text: "Verify 11kV isolation switch and wear dielectric gloves before proceeding.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  if (!isOpen || !dispatchedDtr) return null;

  const sopSteps = aiDiagnosis?.corrective_sop || [
    "1. Verify load disconnection via 11kV air break switch.",
    "2. Inspect core clamping bolts & torque to 45 N·m.",
    "3. Check bushing oil levels and take dielectric BDV sample.",
    "4. Scan replacement DTR QR code to finalize hot-swap binding.",
  ];

  const safetySteps = aiDiagnosis?.safety_protocol || [
    "1. Disconnect and lock out 11kV AB switch.",
    "2. Ground terminals using discharge earth rod.",
  ];

  const handleSimulateQRScan = () => {
    setQrScanned(true);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const successMsg =
        voiceLang === "hi"
          ? `QR कोड सत्यापित हो गया। रिप्लेसमेंट ट्रांसफार्मर ग्रिड से कनेक्ट हो चुका है।`
          : `QR Code validated. Replacement transformer bound successfully. Grid telemetry restored.`;
      speakText(successMsg, voiceLang);
    }

    setTimeout(() => {
      if (onResolveDispatch) onResolveDispatch(dispatchedDtr.id);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in">
      <div className="relative w-full max-w-sm bg-slate-950 border-4 border-slate-700 rounded-[40px] p-3 shadow-2xl shadow-cyan-950/40">
        {/* Smartphone Notch */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 w-24 h-4 bg-slate-800 rounded-full z-10 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-950 mr-2" />
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 z-20 bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-full border border-slate-600 shadow-lg"
          title="Close Companion View"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Phone Inner Screen */}
        <div className="bg-slate-900 rounded-[32px] overflow-hidden pt-8 pb-4 px-4 min-h-[590px] max-h-[640px] flex flex-col text-slate-100 border border-slate-800">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-lg text-slate-950">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-bold text-white leading-none">Urja Companion</h4>
                  <span className="text-[9px] bg-cyan-500/20 text-cyan-300 font-bold px-1.5 py-0.2 rounded border border-cyan-500/30 flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5 text-cyan-400" /> Google AI
                  </span>
                </div>
                <span className="text-[10px] text-slate-400">Gemini 2.5 Flash Connected</span>
              </div>
            </div>

            {/* Language Switcher */}
            <button
              onClick={() => {
                const nextLang = voiceLang === "en" ? "hi" : "en";
                setVoiceLang(nextLang);
              }}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-700"
              title="Toggle Audio Language (English / हिंदी)"
            >
              <Languages className="w-3 h-3 text-yellow-400" />
              <span>{voiceLang === "en" ? "EN" : "हिंदी"}</span>
            </button>
          </div>

          {/* Assigned Lineman Profile Pill */}
          <div className="bg-slate-800/80 rounded-xl p-2 mb-2.5 flex items-center justify-between border border-slate-700/60">
            <div>
              <span className="text-[9px] text-slate-400 uppercase font-semibold block">Dispatched Lineman</span>
              <span className="text-xs font-bold text-cyan-300">{assignedLineman.name}</span>
              <span className="text-[10px] text-slate-400 block">{assignedLineman.vehicle}</span>
            </div>
            <div className="text-right">
              <span className="text-[9px] text-amber-400 font-mono font-bold block">ETA: 8 Mins</span>
              <span className="text-[9px] text-slate-400">{assignedLineman.zone}</span>
            </div>
          </div>

          {/* 4-Tab Navigation */}
          <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl mb-2.5 text-center text-[11px] font-semibold">
            <button
              onClick={() => setActiveTab("briefing")}
              className={`py-1.5 rounded-lg transition-colors ${
                activeTab === "briefing" ? "bg-slate-800 text-cyan-400 shadow" : "text-slate-400"
              }`}
            >
              Diagnostic
            </button>
            <button
              onClick={() => setActiveTab("sop")}
              className={`py-1.5 rounded-lg transition-colors ${
                activeTab === "sop" ? "bg-slate-800 text-cyan-400 shadow" : "text-slate-400"
              }`}
            >
              SOP Checklist
            </button>
            <button
              onClick={() => setActiveTab("chat")}
              className={`py-1.5 rounded-lg transition-colors ${
                activeTab === "chat" ? "bg-slate-800 text-cyan-400 shadow" : "text-slate-400"
              }`}
            >
              AI Co-Pilot
            </button>
            <button
              onClick={() => setActiveTab("qr")}
              className={`py-1.5 rounded-lg transition-colors ${
                activeTab === "qr" ? "bg-slate-800 text-cyan-400 shadow" : "text-slate-400"
              }`}
            >
              QR Swap
            </button>
          </div>

          {/* TAB 1: DIAGNOSTIC & GEMINI BRIEFING */}
          {activeTab === "briefing" && (
            <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-2 pr-1">
              <div className="space-y-2">
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-1 text-red-400 text-[10px] font-bold">
                      <AlertTriangle className="w-3 h-3" /> EMERGENCY DISPATCH
                    </span>
                    <span className="text-[9px] font-mono text-red-300">THI {dispatchedDtr.thi_score}%</span>
                  </div>
                  <h5 className="font-bold text-xs text-white">{dispatchedDtr.name}</h5>
                  <p className="text-[10px] text-slate-300">{dispatchedDtr.substation}</p>
                </div>

                {/* Gemini Live Root Cause Card */}
                <div className="bg-slate-800/80 p-2.5 rounded-xl border border-cyan-500/30 shadow-sm">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-cyan-400 font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> Gemini Root Cause Analysis
                    </span>
                    {aiLoading && <Loader2 className="w-3 h-3 text-cyan-400 animate-spin" />}
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug">
                    {aiDiagnosis?.fault_root_cause || `${dispatchedDtr.fault_label} (${dispatchedDtr.sop_action})`}
                  </p>
                </div>

                {/* Field Safety Protocol Checklist */}
                <div className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl">
                  <span className="text-[10px] text-amber-400 font-bold block mb-1">
                    ⚠️ Mandatory Safety Isolations
                  </span>
                  <ul className="text-[10px] text-amber-200/90 space-y-1">
                    {safetySteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span>•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Voice Action */}
              <div className="space-y-1.5 pt-1">
                <button
                  onClick={() => {
                    const voiceText =
                      voiceLang === "hi" && aiDiagnosis?.hindi_voice_briefing
                        ? aiDiagnosis.hindi_voice_briefing
                        : aiDiagnosis?.english_voice_briefing ||
                          `Priority Alert for Lineman ${assignedLineman.name}. Location: ${dispatchedDtr.name}. Fault: ${dispatchedDtr.fault_label}.`;
                    speakText(voiceText, voiceLang);
                  }}
                  className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                    isSpeaking
                      ? "bg-red-500/20 text-red-300 border border-red-500/40"
                      : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hover:bg-cyan-500/30"
                  }`}
                >
                  {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 animate-bounce" />}
                  {isSpeaking
                    ? "Stop Voice Briefing"
                    : `Play Voice Briefing (${voiceLang === "hi" ? "हिंदी" : "English"})`}
                </button>

                <button
                  onClick={() => setActiveTab("sop")}
                  className="w-full bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-slate-950 font-bold py-2 rounded-xl text-xs shadow-lg"
                >
                  Start On-Site SOP Checklist →
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: SOP CHECKLIST */}
          {activeTab === "sop" && (
            <div className="flex-1 flex flex-col justify-between overflow-y-auto space-y-2">
              <div className="space-y-1.5 overflow-y-auto max-h-[340px] pr-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-white">Gemini Generated SOP Steps</span>
                  <span className="text-[10px] text-cyan-400 font-bold">
                    {completedSteps.length}/{sopSteps.length} Complete
                  </span>
                </div>

                {sopSteps.map((step, idx) => (
                  <div
                    key={idx}
                    onClick={() =>
                      setCompletedSteps((prev) =>
                        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                      )
                    }
                    className={`p-2 rounded-xl border cursor-pointer transition-all ${
                      completedSteps.includes(idx)
                        ? "bg-green-500/10 border-green-500/40 text-green-300"
                        : "bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5">
                        {completedSteps.includes(idx) ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                        ) : (
                          <div className="w-3.5 h-3.5 rounded border border-slate-500" />
                        )}
                      </div>
                      <span className="text-[11px] leading-tight flex-1">{step}</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setActiveTab("qr")}
                className="w-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                Proceed to QR Hot-Swap Scan
              </button>
            </div>
          )}

          {/* TAB 3: AI CO-PILOT CHAT */}
          {activeTab === "chat" && (
            <div className="flex-1 flex flex-col justify-between overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl text-[11px] leading-relaxed ${
                      msg.sender === "lineman"
                        ? "bg-cyan-600/30 text-cyan-200 ml-6 border border-cyan-500/30 text-right"
                        : "bg-slate-800 text-slate-200 mr-4 border border-slate-700"
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex items-center gap-1.5 text-[11px] text-cyan-400 bg-slate-800 p-2 rounded-xl">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Gemini is thinking...</span>
                  </div>
                )}
              </div>

              {/* Chat Input Bar */}
              <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-xl border border-slate-800">
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                  placeholder="Ask Gemini (e.g. torque spec?)..."
                  className="flex-1 bg-transparent text-xs text-white px-2 py-1 outline-none placeholder:text-slate-500"
                />
                <button
                  onClick={handleSendChat}
                  disabled={chatLoading || !inputQuery.trim()}
                  className="bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 p-1.5 rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: QR HOT-SWAP SCANNER */}
          {activeTab === "qr" && (
            <div className="flex-1 flex flex-col justify-between text-center">
              <div className="space-y-2">
                <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
                  <span className="text-xs font-bold text-white block mb-0.5">DTR Unit Hot-Swap Protocol</span>
                  <p className="text-[10px] text-slate-400">
                    Scan the QR code on replacement unit to bind telemetry to grid slot.
                  </p>
                </div>

                {/* Camera Viewfinder Simulator */}
                <div className="relative w-40 h-40 mx-auto bg-slate-950 border-2 border-cyan-500/60 rounded-2xl flex flex-col items-center justify-center overflow-hidden shadow-inner">
                  <div className="absolute inset-2 border border-dashed border-cyan-400/40 rounded-xl" />
                  {qrScanned ? (
                    <div className="flex flex-col items-center animate-in zoom-in">
                      <ShieldCheck className="w-10 h-10 text-green-400 mb-1" />
                      <span className="text-xs font-bold text-green-400">QR Validated!</span>
                      <span className="text-[9px] text-slate-400 font-mono mt-0.5">{dispatchedDtr.qr_key}</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center">
                      <QrCode className="w-12 h-12 text-cyan-400 animate-pulse mb-1" />
                      <span className="text-[9px] text-slate-400">Align QR within frame</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  onClick={handleSimulateQRScan}
                  disabled={qrScanned}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 text-white font-bold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {qrScanned ? "Transformer Restored ✓" : "Simulate QR Scan & Restore Grid"}
                </button>

                <button onClick={onClose} className="w-full py-1 text-slate-400 hover:text-white text-xs">
                  Back to SCADA Portal
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
