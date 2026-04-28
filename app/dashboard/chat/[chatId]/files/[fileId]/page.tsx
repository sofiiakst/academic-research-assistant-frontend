import { api } from "@/convex/_generated/api";
import convex from "@/lib/convex";
import { Id } from "@/convex/_generated/dataModel";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import FileViewer from "@/app/components/FileViewer";

interface FilePageProps {
  params: Promise<{
    chatId: Id<"chats">;
    fileId: Id<"pdfFiles">;
  }>;
}

export default async function FilePage({ params }: FilePageProps) {
  const { chatId, fileId } = await params;

  try {
    const pdf = await convex.query(api.pdfs.getPdfById, {
      id: fileId,
    });

    const pdfUrl = await convex.query(api.pdfs.getStorageUrl, {
      fileId: pdf.storageId,
    });

    return <FileViewer chatId={chatId} fileId={fileId} pdfUrl={pdfUrl} />;
  } catch {
    redirect("/dashboard");
  }
}
