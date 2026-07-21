"use client";
import { CloudUpload, FileText, X } from "lucide-react";
import { useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
  useDroppable,
} from "@dnd-kit/core";
import convex from "@/lib/convex";

function DropZone({
  onFilesDropped,
  isDraggingOver,
  onClick,
}: {
  onFilesDropped: (files: FileList) => void;
  isDraggingOver: boolean;
  onClick: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: "pdf-dropzone" });

  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      className={`cursor-pointer transition-all rounded-2xl border-2 border-dashed p-10 flex flex-col items-center justify-center gap-4 backdrop-blur-md bg-white/5 hover:bg-white/10 ${
        isOver || isDraggingOver
          ? "border-red-300 scale-[1.02] bg-white/10"
          : "border-neutral-600"
      }`}
    >
      <div className="bg-gradient-to-b from-red-400 to-red-200 p-4 rounded-xl shadow-md">
        <CloudUpload className="w-12 h-12 text-black" />
      </div>

      <p className="text-white text-lg font-medium">
        Drag & drop or click to upload PDFs
      </p>

      <p className="text-neutral-300 text-md max-w-lg leading-relaxed">
        Upload up to 10 PDF files{" "}
        <span className="font-bold text-red-300">
          that are all relevant to each other
        </span>{" "}
        for your academic research. Luna will generate a report to help you
        understand and point out the main points of your papers and search for
        more relevant content on trusted sources.
        <br />
        <span className="font-bold text-red-300">
          The process will take a couple of minutes
        </span>
      </p>
    </div>
  );
}

function DashboardPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const router = useRouter();
  const createChat = useMutation(api.chats.createChat);
  const storePdf = useMutation(api.pdfs.storePdf);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        // Require a 8px move before drag starts — avoids mis-firing on clicks
        distance: 8,
      },
    })
  );

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const validateAndSetFiles = useCallback((fileList: File[]) => {
    const pdfs = fileList.filter(
      (file) =>
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
    );

    if (pdfs.length === 0) {
      alert("Only PDF files are allowed.");
      return;
    }

    if (pdfs.length > 10) {
      alert("You can upload up to 10 PDF files.");
      return;
    }

    setFiles((prev) => {
      const combined = [...prev, ...pdfs];
      const unique = Array.from(
        new Map(combined.map((f) => [f.name, f])).values()
      );
      if (unique.length > 10) {
        alert("You can upload up to 10 PDF files.");
        return prev;
      }
      return unique;
    });
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    validateAndSetFiles(Array.from(e.target.files));
    // Reset the input so the same file can be re-selected if removed
    e.target.value = "";
  };

  // Native drag-and-drop from the OS (files dragged from the desktop / file manager)
  // @dnd-kit handles DOM node dragging but NOT external file drops from the OS,
  // so we keep the native dragover/drop handlers on the outer wrapper.
  const handleNativeDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleNativeDragLeave = (e: React.DragEvent) => {
    // Only clear when leaving the outer container
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDraggingOver(false);
    }
  };

  const handleNativeDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files) {
      validateAndSetFiles(Array.from(e.dataTransfer.files));
    }
  };

  // @dnd-kit DragEnd — useful if you later add sortable file chips
  const handleDragEnd = (event: DragEndEvent) => {
    // Extend here if you add sortable file reordering
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (files.length === 0) return;
    setIsSubmitting(true);

    try {
      const chatId = await createChat({ title: "Research Chat" });

      for (const file of files) {
        const { storageId } = await uploadToStorage(file);
        await storePdf({
          chatId,
          storageId,
          fileName: file.name,
          fileSize: file.size,
          round: 1,
        });
      }

      router.push(`/dashboard/chat/${chatId}`);
    } catch (err) {
      console.error(err);
      alert("Something went wrong while creating your research chat.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="relative max-w-2xl w-full">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-black via-neutral-900 to-neutral-800 rounded-3xl" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#1f1f1f_1px,transparent_1px),linear-gradient(to_bottom,#1f1f1f_1px,transparent_1px)] bg-[size:4rem_4rem] rounded-3xl opacity-40" />

          <div
            className="relative p-10 text-center space-y-6"
            onDragOver={handleNativeDragOver}
            onDragLeave={handleNativeDragLeave}
            onDrop={handleNativeDrop}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="application/pdf"
              multiple
              onChange={handleInputChange}
              className="hidden"
            />

            <DropZone
              onFilesDropped={(fl) => validateAndSetFiles(Array.from(fl))}
              isDraggingOver={isDraggingOver}
              onClick={triggerFileInput}
            />

            {files.length > 0 && (
              <div className="bg-white/10 rounded-xl p-4 text-left space-y-4">
                <p className="text-white font-semibold">
                  Selected files ({files.length}/10):
                </p>

                <ul className="space-y-2">
                  {files.map((file, i) => (
                    <li
                      key={`${file.name}-${i}`}
                      className="flex items-center justify-between gap-2 text-sm text-neutral-300 bg-white/5 rounded-lg px-3 py-2"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 shrink-0 text-red-300" />
                        <span className="truncate">{file.name}</span>
                      </span>
                      <button
                        onClick={() => removeFile(i)}
                        className="shrink-0 text-neutral-500 hover:text-red-400 transition"
                        aria-label={`Remove ${file.name}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="w-full py-2 rounded-lg bg-gradient-to-r from-red-400 to-red-200 text-black font-semibold hover:opacity-90 transition disabled:opacity-50"
                >
                  {isSubmitting
                    ? "Creating research chat..."
                    : "Start Analysis"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </DndContext>
  );
}

async function uploadToStorage(
  file: File
): Promise<{ storageId: Id<"_storage"> }> {
  const uploadUrl = await convex.mutation(api.pdfs.generateUploadUrl, {});

  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file, // send File directly, not Uint8Array
  });

  if (!uploadResponse.ok) {
    throw new Error(`Upload failed: ${await uploadResponse.text()}`);
  }

  const { storageId } = await uploadResponse.json();

  if (!storageId) {
    throw new Error("Convex did not return a storageId");
  }

  return { storageId: storageId as Id<"_storage"> };
}

export default DashboardPage;
