import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  chats: defineTable({
    userId: v.string(),
    title: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  pdfFiles: defineTable({
    chatId: v.id("chats"),
    storageId: v.id("_storage"),
    fileName: v.string(),
    fileSize: v.number(),
    uploadedAt: v.number(),
    round: v.number(), // 1 = initial, 2+ = follow-up uploads
  }).index("by_chat", ["chatId"]),

  messages: defineTable({
    chatId: v.id("chats"),
    role: v.union(
      v.literal("assistant"), // AI report or Q&A answer
      v.literal("user"), // typed clarification question
      v.literal("upload") // pdf upload event in the thread
    ),
    content: v.string(),
    // only on "upload" messages
    uploadedFileIds: v.optional(v.array(v.id("pdfFiles"))),
    round: v.optional(v.number()),
    createdAt: v.number(),
    pdfUrl: v.optional(v.string()),
  })
    .index("by_chat", ["chatId"])
    .index("by_chat_and_pdf", ["chatId", "pdfUrl"]),
});
