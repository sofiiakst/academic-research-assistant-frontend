import { v } from "convex/values";
import { mutation, query, internalQuery } from "@/convex/_generated/server";

export const list = query({
  args: { chatId: v.id("chats") },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .order("asc")
      .collect();

    return messages;
  },
});

export const send = mutation({
  args: {
    chatId: v.id("chats"),
    content: v.string(),
    pdfUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Save the user message with preserved newlines
    const messageId = await ctx.db.insert("messages", {
      chatId: args.chatId,
      content: args.content.replace(/\n/g, "\\n"),
      role: "user",
      createdAt: Date.now(),
      pdfUrl: args.pdfUrl,
    });

    return messageId;
  },
});
export const store = mutation({
  args: {
    chatId: v.id("chats"),
    content: v.string(),
    role: v.union(
      v.literal("user"),
      v.literal("assistant"),
      v.literal("upload")
    ),
    uploadedFileIds: v.optional(v.array(v.id("pdfFiles"))),
    round: v.optional(v.number()),
    pdfUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Store message with preserved newlines and escaped backslashes
    const messageId = await ctx.db.insert("messages", {
      chatId: args.chatId,
      content: args.content
        .replace(/\n/g, "\\n") // Preserve newlines
        .replace(/\\/g, "\\\\"), // Escape backslashes only
      role: args.role,
      uploadedFileIds: args.uploadedFileIds,
      round: args.round,
      createdAt: Date.now(),
      pdfUrl: args.pdfUrl,
    });

    return messageId;
  },
});

export const getLastMessage = query({
  args: {
    chatId: v.id("chats"),
  },
  handler: async (ctx, args) => {
    const chat = await ctx.db.get(args.chatId);
    if (!chat) {
      throw new Error("Unauthorized");
    }

    const message = await ctx.db
      .query("messages")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .order("desc")
      .first();

    return message;
  },
});
export const getMessages = query({
  args: {
    chatId: v.id("chats"),
  },
  handler: async (ctx, args) => {
    const chat = await ctx.db.get(args.chatId);
    if (!chat) {
      throw new Error("Unauthorized");
    }

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .order("asc") // Ascending order for chronological messages
      .collect(); // Get all messages instead of just first()

    return messages;
  },
});
export const getMessagesInternal = internalQuery({
  args: {
    chatId: v.id("chats"),
  },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_chat", (q) => q.eq("chatId", args.chatId))
      .order("asc")
      .collect();

    return messages;
  },
});
export const getMessagesByPdf = query({
  args: {
    chatId: v.id("chats"),
    pdfUrl: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("messages")
      .withIndex("by_chat_and_pdf", (q) =>
        q.eq("chatId", args.chatId).eq("pdfUrl", args.pdfUrl)
      )
      .order("asc")
      .collect();
  },
});
