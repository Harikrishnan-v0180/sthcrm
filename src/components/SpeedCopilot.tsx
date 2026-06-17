"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Bot } from "lucide-react";

export function SpeedCopilot() {
  const router = useRouter();
  const [aiText, setAiText] = useState("Speed is asleep. Say 'Hey Jarvis' to wake.");
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    // Connect to the Python FastAPI Backend
    // The Python backend handles the microphone 24/7. This React component is just the "Eyes" and "Mouth".
    const ws = new WebSocket("ws://localhost:8000/ws");

    ws.onopen = () => {
      console.log("Connected to Speed AI Backend");
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "status") {
        if (data.status === "listening") {
          setIsActive(true);
          setAiText("Listening...");
        } else if (data.status === "thinking") {
          setAiText("Thinking...");
        } else if (data.status === "asleep") {
          setIsActive(false);
          setAiText("Speed is asleep. Say 'Hey Jarvis' to wake.");
        }
      }

      if (data.type === "ai_response") {
        setAiText(data.text);

        // Zero-Latency TTS using native browser voices
        const utterance = new SpeechSynthesisUtterance(data.text);
        utterance.rate = 1.1;

        // When speech finishes, go back to sleep visually
        utterance.onend = () => {
          setTimeout(() => {
            setIsActive(false);
            setAiText("Speed is asleep. Say 'Hey Speed' to wake.");
          }, 3000);
        };

        window.speechSynthesis.speak(utterance);

        // UI Control: Auto-navigate the screen without the user clicking anything!
        if (data.ui_command && data.ui_command.action === "navigate") {
          console.log("Magic Copilot Command:", data.ui_command);
          router.push(data.ui_command.target);
        }
      }
    };

    ws.onclose = () => setAiText("Speed disconnected.");

    return () => {
      ws.close();
    };
  }, [router]);

  // If asleep, we can hide the widget entirely or just show a tiny indicator.
  if (!isActive && aiText.includes("asleep")) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center space-x-4">
      <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 text-white px-4 py-3 rounded-2xl shadow-2xl max-w-[300px] text-sm animate-in fade-in slide-in-from-bottom-4">
        <p className="flex items-center gap-2 font-medium">
          <Bot className={`w-4 h-4 ${isActive ? "text-emerald-400 animate-pulse" : "text-zinc-500"}`} />
          {aiText}
        </p>
      </div>
    </div>
  );
}
