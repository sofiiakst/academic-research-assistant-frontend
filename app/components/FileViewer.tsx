"use client";

import MessageBubble from "@/app/components/MessageBubble";
import { Id } from "@/convex/_generated/dataModel";
import PdfChatPanel from "./SmallChatInterface";

export default function FileViewer({
  pdfUrl,
  chatId,
  fileId,
}: {
  chatId: Id<"chats">;
  fileId: Id<"pdfFiles">;
  pdfUrl: string | null;
}) {
  return (
    <main className="h-screen bg-black text-white flex">
      {/* LEFT — PDF */}
      <div className="w-1/2 border-r border-neutral-800">
        {pdfUrl ? (
          <iframe src={pdfUrl} className="w-full h-full" />
        ) : (
          <div className="flex items-center justify-center h-full text-neutral-500">
            Loading PDF...
          </div>
        )}
      </div>

      {/* RIGHT — CHAT */}
      <PdfChatPanel chatId={chatId} initialMessages={[]} pdfUrl={pdfUrl} />
    </main>
  );
}
