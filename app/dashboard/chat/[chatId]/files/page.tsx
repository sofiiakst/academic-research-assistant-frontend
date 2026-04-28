import { api } from "@/convex/_generated/api";
import convex from "@/lib/convex";
import { Id } from "@/convex/_generated/dataModel";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import FilesList from "@/app/components/FilesList";

interface FilesPageProps {
  params: Promise<{
    chatId: Id<"chats">;
  }>;
}

export default async function FilesPage({ params }: FilesPageProps) {
  const { chatId } = await params;

  try {
    const pdfs = await convex.query(api.pdfs.getPdfsByChat, {
      chatId,
    });

    return <FilesList chatId={chatId} pdfs={pdfs} />;
  } catch (err) {
    console.log(err);
    throw err;
  }
}
