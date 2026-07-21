"use client";

import { Doc, Id } from "@/convex/_generated/dataModel";
import { ArrowRight, FileUp, FileText, X, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "../../components/ui/button";
import { ChatRequestBody, StreamMessageType } from "@/lib/types";
import { createSSEParser } from "@/lib/createSSEParser";
import { api } from "@/convex/_generated/api";
import convex from "@/lib/convex";
import MessageBubble from "./MessageBubble";
import { useQuery, useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

interface ChatInterfaceProps {
  chatId: Id<"chats">;
  initialMessages: Doc<"messages">[];
}

// ─── Animated "Creating Report" banner ───────────────────────────────────────
function CreatingReportBanner({ currentTool }: { currentTool: string | null }) {
  // Map Python tool_start names → banner step index
  const toolStepMap: Record<string, number> = {
    extract_claims: 0,
    compare_viewpoints: 1,
    find_external_sources: 2,
    assemble_report: 3,
  };

  const steps = [
    "Extracting claims from papers…",
    "Comparing author viewpoints…",
    "Searching trusted sources…",
    "Assembling your report…",
    "Finalising…",
  ];

  const activeStep = currentTool !== null ? (toolStepMap[currentTool] ?? 0) : 0;
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(false);
    const t = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(t);
  }, [activeStep]);

  return (
    <div className="w-full flex flex-col items-center justify-center gap-6 py-16 select-none">
      <div className="relative flex items-center justify-center">
        <span className="absolute h-20 w-20 rounded-full bg-red-400/20 animate-ping" />
        <span className="absolute h-14 w-14 rounded-full bg-red-400/30 animate-pulse" />
        <span className="relative h-10 w-10 rounded-full bg-gradient-to-br from-red-400 to-red-200 shadow-lg shadow-red-400/40 flex items-center justify-center">
          <Loader2 className="h-5 w-5 text-black animate-spin" />
        </span>
      </div>

      <div className="text-center space-y-2">
        <p className="text-white text-xl font-semibold tracking-tight">
          Creating your report
        </p>
        <p
          className={`text-neutral-400 text-sm transition-opacity duration-300 ${
            visible ? "opacity-100" : "opacity-0"
          }`}
        >
          {steps[activeStep]}
        </p>
      </div>

      <div className="flex gap-1.5">
        {steps.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all duration-500 ${
              i === activeStep
                ? "w-5 bg-red-400"
                : i < activeStep
                  ? "w-1.5 bg-red-400/40"
                  : "w-1.5 bg-neutral-700"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// ─── PDF pill ─────────────────────────────────────────────────────────────────
function PdfPill({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-1.5 bg-white/10 border border-red-100/20 text-red-100 text-xs rounded-lg px-2.5 py-1.5 max-w-[180px]">
      <FileText className="h-3 w-3 shrink-0 text-red-300" />
      <span className="truncate">{name}</span>
      <button
        onClick={onRemove}
        className="shrink-0 text-neutral-500 hover:text-red-400 transition ml-0.5"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

// ─── Shared stream processor ──────────────────────────────────────────────────
// Works for BOTH Python SSE and Next.js SSE — identical wire format.
async function processStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  onChunk: (chunk: string) => Promise<void>
) {
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      await onChunk(new TextDecoder().decode(value));
    }
  } finally {
    reader.releaseLock();
  }
}

// ─── Main component ───────────────────────────────────────────────────────────
function ChatInterface({ chatId, initialMessages }: ChatInterfaceProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<Doc<"messages">[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [streamedResponse, setStreamedResponse] = useState("");

  // currentTool drives CreatingReportBanner during report gen,
  // and shows tool activity indicator during chat.
  const [currentTool, setCurrentTool] = useState<string | null>(null);

  const [reportStatus, setReportStatus] = useState<
    "idle" | "generating" | "done"
  >(initialMessages.length > 0 ? "done" : "generating");

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const pdfs = useQuery(api.pdfs.getPdfsByChat, { chatId });
  const storePdf = useMutation(api.pdfs.storePdf);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [streamedResponse, messages]);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  // ── Report generation — SSE stream FROM PYTHON ────────────────────────────
  // Python emits the exact same SSE protocol as Next.js:
  // connected → token(progress) → tool_start/tool_end → token(report) → [DONE]
  // createSSEParser handles both identically.
  useEffect(() => {
    if (pdfs === undefined) return;
    if (initialMessages.length > 0) {
      setReportStatus("done");
      return;
    }

    triggerReportGeneration();
  }, [pdfs !== undefined]);

  async function triggerReportGeneration() {
    setReportStatus("generating");
    setStreamedResponse("");
    setCurrentTool(null);

    try {
      const signedUrls: string[] = [];
      for (const pdf of pdfs ?? []) {
        const url = await convex.query(api.pdfs.getStorageUrl, {
          fileId: pdf.storageId,
        });
        if (url) signedUrls.push(url);
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_FASTAPI_URL}/generate-report`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, pdf_urls: signedUrls }),
        }
      );

      if (!res.ok) throw new Error(await res.text());
      if (!res.body) throw new Error("No response body from Python");

      const parser = createSSEParser();
      const reader = res.body.getReader();

      await processStream(reader, async (chunk) => {
        const sseMessages = parser.parse(chunk);

        for (const msg of sseMessages) {
          switch (msg.type) {
            case StreamMessageType.Connected:
              // Python confirmed alive — nothing to render
              break;

            case StreamMessageType.Token:
              // Progress text ("Downloading PDFs…") AND final report tokens
              // both come through here — just accumulate and display
              if ("token" in msg && msg.token) {
                setStreamedResponse((prev) => prev + msg.token);
              }
              break;

            case StreamMessageType.ToolStart:
              // Advance the banner step to the current pipeline stage
              if ("tool" in msg) setCurrentTool(msg.tool);
              break;

            case StreamMessageType.ToolEnd:
              // Keep showing the current step — don't clear until next tool_start
              break;

            case StreamMessageType.Error:
              if ("error" in msg) throw new Error(msg.error);
              break;

            case StreamMessageType.Done:
              // Python already stored the report in Convex before emitting [DONE].
              // Fetch the updated message list so the report appears as a bubble.
              const updated = await convex.query(api.messages.getMessages, {
                chatId,
              });
              setMessages(updated);
              setStreamedResponse("");
              setCurrentTool(null);
              setReportStatus("done");
              return;
          }
        }
      });
    } catch (err) {
      console.error("Report generation failed:", err);
      setReportStatus("done"); // fail open — user can still chat
    }
  }

  // ── Chat submit — SSE stream FROM NEXT.JS /api/chat/stream ───────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading || reportStatus === "generating") return;

    setInput("");
    setStreamedResponse("");
    setCurrentTool(null);
    setIsLoading(true);

    const optimistic: Doc<"messages"> = {
      _id: `temp_${Date.now()}`,
      chatId,
      content: trimmed,
      role: "user",
      createdAt: Date.now(),
    } as Doc<"messages">;

    await convex.mutation(api.messages.send, {
      chatId,
      content: trimmed,
    });

    setMessages((prev) => [...prev, optimistic]);

    let fullResponse = "";
    const newStorageIds: Id<"_storage">[] = [];
    try {
      if (pendingFiles.length > 0) {
        const currentRound =
          (pdfs?.reduce((max, p) => Math.max(max, p.round ?? 1), 1) ?? 1) + 1;

        for (const file of pendingFiles) {
          const storageId = await uploadToStorage(file);
          newStorageIds.push(storageId);
          await storePdf({
            chatId,
            storageId,
            fileName: file.name,
            fileSize: file.size,
            round: currentRound,
          });
        }
        setPendingFiles([]);
      }

      const newPdfUrls = await Promise.all(
        newStorageIds.map((id) =>
          convex.query(api.pdfs.getStorageUrl, { fileId: id })
        )
      );

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_FASTAPI_URL}/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            messages: messages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            new_message: trimmed,
            pdf_urls: newPdfUrls.filter(Boolean),
          }),
        }
      );

      if (!response.ok) throw new Error(await response.text());
      if (!response.body) throw new Error("No response body");

      const parser = createSSEParser();
      const reader = response.body.getReader();

      await processStream(reader, async (chunk) => {
        const msgs = parser.parse(chunk);

        for (const msg of msgs) {
          switch (msg.type) {
            case StreamMessageType.Token:
              if ("token" in msg && msg.token.trim() !== "") {
                fullResponse += msg.token;
                setStreamedResponse(fullResponse);
              }
              break;

            case StreamMessageType.ToolStart:
              if ("tool" in msg) setCurrentTool(msg.tool);
              break;

            case StreamMessageType.ToolEnd:
              setCurrentTool(null);
              break;

            case StreamMessageType.Error:
              if ("error" in msg) throw new Error(msg.error);
              break;

            case StreamMessageType.Done:
              // Chat stream: Next.js handles storage (existing behaviour)

              setMessages((prev) => [
                ...prev,
                {
                  _id: `temp_assistant_${Date.now()}`,
                  chatId,
                  content: fullResponse,
                  role: "assistant",
                  createdAt: Date.now(),
                } as Doc<"messages">,
              ]);
              setStreamedResponse("");
              return;
          }
        }
      });
    } catch (err) {
      console.error(err);
      setMessages((prev) => prev.filter((m) => m._id !== optimistic._id));
      setStreamedResponse("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── PDF attachment ────────────────────────────────────────────────────────
  const handleNewFiles = useCallback((fileList: FileList | null) => {
    if (!fileList) return;
    const newPdfs = Array.from(fileList).filter(
      (f) =>
        f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (newPdfs.length === 0) return;
    setPendingFiles((prev) =>
      Array.from(
        new Map([...prev, ...newPdfs].map((f) => [f.name, f])).values()
      ).slice(0, 10)
    );
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const isInputDisabled = isLoading || reportStatus === "generating";

  return (
    <DndContext sensors={sensors}>
      <main className="flex flex-col h-[calc(100vh-theme(spacing.14))] bg-black">
        <section className="flex-1 overflow-y-auto">
          <div className="max-w-8xl mx-auto  px-4 py-6 space-y-4">
            {reportStatus === "generating" ? (
              <CreatingReportBanner currentTool={currentTool} />
            ) : (
              <>
                {messages.map((message) => (
                  <MessageBubble
                    key={message._id}
                    content={message.content}
                    isUser={message.role === "user"}
                  />
                ))}

                {streamedResponse &&
                  !messages.some((m) => m.content === streamedResponse) && (
                    <MessageBubble content={streamedResponse} />
                  )}

                {isLoading && !streamedResponse && (
                  <div className="flex justify-start animate-in fade-in-0">
                    <div className="rounded-2xl px-4 py-3 bg-neutral-900 border border-neutral-800 rounded-bl-none">
                      <div className="flex items-center gap-1.5">
                        {[0.3, 0.15, 0].map((delay, i) => (
                          <div
                            key={i}
                            className="h-1.5 w-1.5 rounded-full bg-neutral-500 animate-bounce"
                            style={{ animationDelay: `-${delay}s` }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>
        </section>

        <footer className="border-t border-neutral-800 bg-black px-4 py-3">
          <div className="max-w-3xl mx-auto space-y-2">
            {pendingFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 pb-1">
                {pendingFiles.map((f, i) => (
                  <PdfPill
                    key={`${f.name}-${i}`}
                    name={f.name}
                    onRemove={() =>
                      setPendingFiles((prev) => prev.filter((_, j) => j !== i))
                    }
                  />
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="relative flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/chat/${chatId}/files`)}
                  className="shrink-0 mb-1.5 h-9 px-3 flex items-center gap-1.5 rounded-xl border border-blue-400/30 bg-neutral-900 text-blue-200 hover:bg-neutral-800 hover:border-blue-300/60 transition"
                >
                  <FileText className="h-4 w-4" />
                  <span className="text-xs">Current Files</span>
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleNewFiles(e.target.files);
                    e.target.value = "";
                  }}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isInputDisabled}
                  title="Attach more PDFs"
                  className="shrink-0 mb-1.5 h-9 w-9 flex items-center justify-center rounded-xl border border-red-100/30 bg-neutral-900 text-red-200 hover:bg-neutral-800 hover:border-red-300/60 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <FileUp className="h-4 w-4" />
                </button>

                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    adjustHeight();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e as any);
                    }
                  }}
                  placeholder={
                    reportStatus === "generating"
                      ? "Generating report, please wait…"
                      : "Ask anything about your papers…"
                  }
                  rows={1}
                  disabled={isInputDisabled}
                  className="flex-1 py-2.5 px-4 rounded-2xl border border-red-100/20 focus:outline-none focus:ring-1 focus:ring-red-400/40 focus:border-red-400/40 bg-neutral-900 text-red-100 placeholder:text-neutral-600 resize-none overflow-hidden min-h-[44px] max-h-[200px] transition disabled:opacity-50 disabled:cursor-not-allowed"
                />

                <Button
                  type="submit"
                  disabled={isInputDisabled || !input.trim()}
                  className="shrink-0 mb-1.5 h-9 w-9 p-0 flex items-center justify-center rounded-xl bg-red-200 hover:bg-red-300 text-black transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </div>
        </footer>
      </main>
    </DndContext>
  );
}

async function uploadToStorage(file: File): Promise<Id<"_storage">> {
  // Step 1 — get a short-lived upload URL from Convex
  const uploadUrl = await convex.mutation(api.pdfs.generateUploadUrl, {});

  // Step 2 — POST the raw file bytes directly to that URL
  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file, // ← send the File object directly, NOT new Uint8Array(arrayBuffer)
  });

  if (!uploadResponse.ok) {
    throw new Error(`Upload failed: ${await uploadResponse.text()}`);
  }

  // Step 3 — Convex returns { storageId: "..." }
  const { storageId } = await uploadResponse.json();

  if (!storageId) {
    throw new Error("Convex did not return a storageId");
  }

  return storageId as Id<"_storage">;
}
export default ChatInterface;
