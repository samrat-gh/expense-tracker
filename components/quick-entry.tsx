"use client";

import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { parseEntryAI } from "@/lib/actions/ai";
import { cn } from "@/lib/utils";
import { type ParsedEntry, parseEntry } from "@/lib/voice";

interface Named {
  id: string;
  name: string;
  type: string;
}

// Minimal shape of the browser's Web Speech API (not in TS's DOM lib).
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

const LANGS = [
  { code: "en-IN", label: "EN" },
  { code: "ne-NP", label: "ने" },
];
const LANG_KEY = "quick-entry-lang";

// One line, typed or spoken, that fills the transaction form. Free: uses the
// browser's built-in speech recognition (Chrome, Edge, Safari). Typing works
// everywhere.
export default function QuickEntry({
  accounts,
  categories,
  onParsed,
}: {
  accounts: Named[];
  categories: Named[];
  onParsed: (entry: ParsedEntry) => void;
}) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [Speech, setSpeech] = useState<RecognitionCtor | null>(null);
  const [lang, setLang] = useState(LANGS[0].code);
  const [parsing, setParsing] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const applied = useRef("");

  // Feature-detect after mount so server and client render the same markup.
  useEffect(() => {
    const w = window as unknown as Record<string, RecognitionCtor | undefined>;
    setSpeech(() => w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null);
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved) setLang(saved);
    } catch {}
    return () => recognition.current?.stop();
  }, []);

  // Gemini first, keyword rules if it's off, slow, or fails.
  const apply = async (value: string) => {
    if (!value.trim() || parsing) return;
    setParsing(true);
    const entry =
      (await parseEntryAI(value).catch(() => null)) ??
      parseEntry(value, accounts, categories);
    setParsing(false);
    applied.current = value;
    onParsed(entry);
    if (entry.amount === undefined) toast.warning("Couldn't hear an amount");
  };

  const toggleListening = () => {
    if (!Speech) return;
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const r = new Speech();
    r.lang = lang;
    r.interimResults = false;
    r.onresult = (e) => {
      const said = e.results[0][0].transcript;
      setText(said);
      apply(said);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed") toast.error("Microphone access blocked");
      else if (e.error !== "no-speech" && e.error !== "aborted")
        toast.error(`Voice input failed: ${e.error}`);
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  };

  const switchLang = () => {
    const next = lang === LANGS[0].code ? LANGS[1].code : LANGS[0].code;
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {}
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              // First Enter fills the form for review, second Enter saves.
              if (text.trim() && text === applied.current)
                e.currentTarget.form?.requestSubmit();
              else apply(text);
            }
          }}
          placeholder={listening ? "Listening..." : "500 momo esewa"}
          readOnly={parsing}
          aria-label="Quick entry"
          autoFocus
        />
        {Speech && (
          <>
            <button
              type="button"
              onClick={switchLang}
              className="rounded-md border border-input px-2 text-xs"
              title="Voice language"
            >
              {LANGS.find((l) => l.code === lang)?.label ?? "EN"}
            </button>
            <button
              type="button"
              onClick={toggleListening}
              className={cn(
                "rounded-md border border-input px-3",
                listening && "animate-pulse border-red-500 text-red-500",
              )}
              title={listening ? "Stop" : "Speak"}
              aria-label={listening ? "Stop listening" : "Speak a transaction"}
            >
              {listening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          </>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {parsing
          ? "Reading it..."
          : "Type or say it, then check the fields below."}
      </p>
    </div>
  );
}
