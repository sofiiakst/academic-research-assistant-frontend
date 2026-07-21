"use client";

import { Doc, Id } from "@/convex/_generated/dataModel";
import { useState, useRef, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import MessageBubble from "@/app/components/MessageBubble";
import { StreamMessageType } from "@/lib/types";
import { createSSEParser } from "@/lib/createSSEParser";
import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";

interface PdfChatPanelProps {
  chatId: Id<"chats">;
  pdfUrl: string | null;
  initialMessages: [];
}

function processStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onChunk: (chunk: string) => Promise<void>
) {
  const decoder = new TextDecoder();
  return (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        await onChunk(decoder.decode(value));
      }
    } finally {
      reader.releaseLock();
    }
  })();
}

export default function PdfChatPanel({ chatId, pdfUrl }: PdfChatPanelProps) {
  const [input, setInput] = useState("");
  const [streamedResponse, setStreamedResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<
    {
      role: string;
      content: string;
      _id: string;
    }[]
  >([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── Live message history filtered by chatId + pdfUrl ──────────────────────
  // useQuery re-runs automatically when new messages are stored in Convex
  const persistedMessages = useQuery(
    api.messages.getMessagesByPdf,
    pdfUrl ? { chatId, pdfUrl } : "skip" // skip query if no pdfUrl yet
  );

  // Merge persisted + optimistic, deduplicating by content
  const allMessages = [
    ...(persistedMessages ?? []),
    ...optimisticMessages.filter(
      (o) => !(persistedMessages ?? []).some((p) => p.content === o.content)
    ),
  ];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allMessages, streamedResponse]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    setInput("");
    setIsLoading(true);
    setStreamedResponse("");

    // Optimistic user message — shows instantly before Convex confirms
    const tempId = `temp_${Date.now()}`;
    setOptimisticMessages((prev) => [
      ...prev,
      { role: "user", content: trimmed, _id: tempId },
    ]);

    let fullResponse = "";

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_FASTAPI_URL}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            messages: (persistedMessages ?? []).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            new_message: trimmed,
            pdf_urls: pdfUrl ? [pdfUrl] : [],
          }),
        }
      );

      if (!response.ok || !response.body) {
        throw new Error(await response.text());
      }

      const parser = createSSEParser();
      const reader = response.body.getReader();

      await processStream(reader, async (chunk) => {
        const msgs = parser.parse(chunk);
        for (const msg of msgs) {
          switch (msg.type) {
            case StreamMessageType.Token:
              if ("token" in msg && msg.token) {
                fullResponse += msg.token;
                setStreamedResponse(fullResponse);
              }
              break;

            case StreamMessageType.Done:
              // Python stored both messages in Convex — useQuery will
              // automatically refresh and show them. Clear optimistic state.
              setOptimisticMessages([]);
              setStreamedResponse("");
              return;
          }
        }
      });
    } catch (err) {
      console.error(err);
      setOptimisticMessages((prev) => prev.filter((m) => m._id !== tempId));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-1/2 flex flex-col border-l border-neutral-800">
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {allMessages.map((m) => (
          <MessageBubble
            key={m._id}
            content={m.content}
            isUser={m.role === "user"}
          />
        ))}

        {streamedResponse && <MessageBubble content={streamedResponse} />}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-neutral-800 p-3 flex gap-2 mb-15"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e as any);
            }
          }}
          placeholder="Ask about this PDF..."
          className="flex-1 px-4 py-2 rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-600"
        />
        <Button
          type="submit"
          disabled={!input.trim() || isLoading}
          className="h-10 w-10 p-0 flex items-center justify-center"
        >
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
