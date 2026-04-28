import { v } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";

export const generateUploadUrl = mutation({
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const getStorageUrl = query({
  args: {
    fileId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    // Get a temporary URL that can be used to download the file
    return await ctx.storage.getUrl(args.fileId);
  },
});

export const storePdf = mutation({
  args: {
    chatId: v.id("chats"),
    storageId: v.id("_storage"),
    fileName: v.string(),
    fileSize: v.number(),
    round: v.number(), // 1 = initial upload, 2+ = follow-up rounds
  },
  handler: async (ctx, args) => {
    const pdfId = await ctx.db.insert("pdfFiles", {
      chatId: args.chatId,
      storageId: args.storageId,
      fileName: args.fileName,
      fileSize: args.fileSize,
      round: args.round,
      uploadedAt: Date.now(),
    });

    return pdfId;
  },
});

export const getPdfsByChat = query({
  args: {
    chatId: v.id("chats"),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pdfFiles")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .collect();
  },
});

// get pdfs filtered by round — useful when sending only new pdfs to FastAPI
export const getPdfsByRound = query({
  args: {
    chatId: v.id("chats"),
    round: v.number(),
  },
  handler: async (ctx, args) => {
    const all = await ctx.db
      .query("pdfFiles")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .collect();

    return all.filter((pdf) => pdf.round === args.round);
  },
});

export const getPdfsInternal = internalQuery({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("pdfFiles")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .collect();
  },
});
// convex/pdfFiles.ts

export const getByStorageIds = query({
  args: {
    storageIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const files = await ctx.db
      .query("pdfFiles")
      .filter((q) =>
        q.or(...args.storageIds.map((id) => q.eq(q.field("storageId"), id)))
      )
      .collect();

    return files.map((f) => ({
      storageId: f.storageId,
      fileName: f.fileName,
    }));
  },
});
export const getPdfById = query({
  args: {
    id: v.id("pdfFiles"),
  },
  handler: async (ctx, args) => {
    const pdf = await ctx.db.get(args.id);

    if (!pdf) {
      throw new Error("PDF not found");
    }

    return pdf;
  },
});
