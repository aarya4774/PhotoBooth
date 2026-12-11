"use client";

import { useState } from "react";
import {
  Dice5,
  Heart,
  HelpCircle,
  MessageSquare,
  Music,
  Send,
  Smile,
  Sparkles,
} from "lucide-react";
import { COUPLE_QUIZ_QUESTIONS } from "@/lib/constants";
import type { ChatNote, ParticipantRole, QuizAnswerState } from "@/lib/types";
import { LiquidGlass } from "./LiquidGlass";

interface BoothExtrasBarProps {
  activePose: string;
  activeChallenge: string;
  quiz: QuizAnswerState;
  messages: ChatNote[];
  myRole: ParticipantRole;
  hostName: string;
  guestName: string;
  musicPlaying: boolean;
  onDrawPose: (kind: "pose" | "challenge") => void;
  onAnswerQuiz: (questionIndex: number, answer: string) => void;
  onNextQuiz: (nextIdx: number) => void;
  onSendHug: () => void;
  onSendHeart: () => void;
  onSendNote: (text: string) => void;
  onToggleMusic: () => void;
}

export function BoothExtrasBar({
  activePose,
  activeChallenge,
  quiz,
  messages,
  myRole,
  hostName,
  guestName,
  musicPlaying,
  onDrawPose,
  onAnswerQuiz,
  onNextQuiz,
  onSendHug,
  onSendHeart,
  onSendNote,
  onToggleMusic,
}: BoothExtrasBarProps) {
  const [activeTab, setActiveTab] = useState<"poses" | "quiz" | "notes">("poses");
  const [noteInput, setNoteInput] = useState("");

  const currentQuestion =
    COUPLE_QUIZ_QUESTIONS[quiz.questionIndex % COUPLE_QUIZ_QUESTIONS.length];
  const myAnswer = myRole === "host" ? quiz.hostAnswer : quiz.guestAnswer;
  const partnerAnswer = myRole === "host" ? quiz.guestAnswer : quiz.hostAnswer;
  const partnerLabel = myRole === "host" ? guestName : hostName;

  const submitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    onSendNote(noteInput.trim());
    setNoteInput("");
  };

  return (
    <LiquidGlass className="rounded-[24px] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-graphite/10 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("poses")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all ${
              activeTab === "poses"
                ? "bg-graphite text-ivory"
                : "bg-white/65 text-graphite hover:bg-white"
            }`}
          >
            <Dice5 className="h-3.5 w-3.5" />
            Poses
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("quiz")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all ${
              activeTab === "quiz"
                ? "bg-graphite text-ivory"
                : "bg-white/65 text-graphite hover:bg-white"
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Quiz
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("notes")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all ${
              activeTab === "notes"
                ? "bg-graphite text-ivory"
                : "bg-white/65 text-graphite hover:bg-white"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Notes ({messages.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSendHug}
            className="inline-flex items-center gap-1.5 rounded-full bg-blush/90 px-3.5 py-1.5 text-xs font-medium text-graphite transition-colors hover:bg-blush"
          >
            <Sparkles className="h-3 w-3" />
            Send a Hug
          </button>

          <button
            type="button"
            onClick={onSendHeart}
            title="Send pulse"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-graphite hover:bg-white"
          >
            <Heart className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            title={musicPlaying ? "Pause ambient music" : "Play ambient music"}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs transition-all ${
              musicPlaying
                ? "bg-graphite text-ivory"
                : "bg-white/70 text-graphite hover:bg-white"
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            {musicPlaying ? "Ambient On" : "Ambient"}
          </button>
        </div>
      </div>

      <div className="pt-3">
        {activeTab === "poses" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/80 bg-white/55 p-3.5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                <span>Pose Prompt</span>
                <button
                  type="button"
                  onClick={() => onDrawPose("pose")}
                  className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-graphite hover:underline"
                >
                  <Dice5 className="h-3 w-3" />
                  Shuffle
                </button>
              </div>
              <p className="text-sm font-light leading-relaxed text-graphite">
                {activePose}
              </p>
            </div>

            <div className="rounded-2xl border border-white/80 bg-white/55 p-3.5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                <span>Expression</span>
                <button
                  type="button"
                  onClick={() => onDrawPose("challenge")}
                  className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-graphite hover:underline"
                >
                  <Smile className="h-3 w-3" />
                  Shuffle
                </button>
              </div>
              <p className="text-sm font-light leading-relaxed text-graphite">
                {activeChallenge}
              </p>
            </div>
          </div>
        )}

        {activeTab === "quiz" && (
          <div className="rounded-2xl border border-white/80 bg-white/55 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-brown">
                Question {(quiz.questionIndex % COUPLE_QUIZ_QUESTIONS.length) + 1} /{" "}
                {COUPLE_QUIZ_QUESTIONS.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  onNextQuiz((quiz.questionIndex + 1) % COUPLE_QUIZ_QUESTIONS.length)
                }
                className="text-xs font-medium text-graphite underline underline-offset-4"
              >
                Next
              </button>
            </div>
            <p className="text-base font-normal text-graphite">
              {currentQuestion.prompt}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onAnswerQuiz(quiz.questionIndex, opt)}
                  className={`rounded-full px-3.5 py-1.5 text-xs transition-all ${
                    myAnswer === opt
                      ? "bg-graphite text-ivory"
                      : "border border-graphite/10 bg-white/80 text-graphite hover:bg-white"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 border-t border-graphite/10 pt-2.5 font-mono text-[10px] text-muted-brown">
              <span>You: {myAnswer ?? "—"}</span>
              <span>
                {partnerLabel}: {partnerAnswer ?? "Thinking..."}
              </span>
            </div>
          </div>
        )}

        {activeTab === "notes" && (
          <div className="space-y-2.5">
            <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-2xl border border-white/80 bg-white/55 p-3">
              {messages.length === 0 ? (
                <p className="py-3 text-center text-xs font-light text-muted-brown">
                  Leave a short note while getting ready.
                </p>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className="text-xs">
                    <span className="font-medium text-graphite">{msg.senderName}: </span>
                    <span className="font-light text-graphite/85">{msg.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={submitNote} className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Write a quiet note..."
                maxLength={180}
                className="flex-1 rounded-full border border-graphite/10 bg-white/75 px-4 py-2 text-xs text-graphite focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-graphite px-4 py-2 text-xs font-medium text-ivory"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </LiquidGlass>
  );
}
