"use client";

import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Id } from "@/convex/_generated/dataModel";

export default function FilesList({
  chatId,
  pdfs,
}: {
  chatId: Id<"chats">;
  pdfs: any[];
}) {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-black text-white px-6 py-8">
      <h1 className="text-2xl font-semibold mb-6">Your Files</h1>

      <div className="flex flex-col gap-3 items-center">
        {pdfs.map((pdf) => (
          <div
            key={pdf._id}
            onClick={() =>
              router.push(`/dashboard/chat/${chatId}/files/${pdf._id}`)
            }
            className="cursor-pointer flex items-center gap-3 p-4 rounded-xl border border-neutral-800 bg-neutral-900 hover:bg-neutral-800 transition"
          >
            <FileText className="h-5 w-5 text-red-300" />
            <div className="flex flex-col ">
              <span className="text-sm font-medium">{pdf.fileName}</span>
              <span className="text-xs text-neutral-500">
                {((pdf.fileSize ?? 0) / 1024 / 1024).toFixed(2)} MB
              </span>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
