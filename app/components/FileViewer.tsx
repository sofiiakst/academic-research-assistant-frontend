"use client";

import MessageBubble from "@/app/components/MessageBubble";
import { Id } from "@/convex/_generated/dataModel";
import PdfChatPanel from "./SmallChatInterface";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export default function FileViewer({
  pdfUrl,
  chatId,
  fileId,
}: {
  chatId: Id<"chats">;
  fileId: Id<"pdfFiles">;
  pdfUrl: string | null;
}) {
  const router = useRouter();

  const handleBackToReport = () => {
    router.push(`/dashboard/chat/${chatId}`);
    router.refresh();
  };
  return (
    <main className="h-screen bg-black text-white flex flex-col">
      <div className="flex justify-center h-15 px-4 py-2 border-b border-neutral-800 bg-black shrink-0">
        <button
          onClick={handleBackToReport}
          className="group flex items-center gap-2 px-6 py-1  rounded-xl
                     border border-red-100/20 bg-neutral-900 text-red-100
                     hover:bg-neutral-800 hover:border-red-300/50
                     transition text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back to Report
        </button>
      </div>
      <div className="flex flex-row flex-1 min-h-0">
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
      </div>
      <div className="flex justify-center h-15 px-4 py-2 border-b border-neutral-800 bg-black shrink-0 mb-2">
        <button
          onClick={handleBackToReport}
          className="group flex items-center gap-2 px-6 py-1  rounded-xl
                     border border-red-100/20 bg-neutral-900 text-red-100
                     hover:bg-neutral-800 hover:border-red-300/50
                     transition text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Back to Report
        </button>
      </div>
    </main>
  );
}
