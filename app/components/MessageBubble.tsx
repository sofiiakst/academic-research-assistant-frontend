"use client";

import { useUser } from "@clerk/nextjs";
import { Avatar, AvatarFallback, AvatarImage } from "@radix-ui/react-avatar";
import { Cat, ExternalLink } from "lucide-react";
import React from "react";
import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import MermaidChart from "./MermaidChart";

interface MessageBubbleProps {
  content: string;
  isUser?: boolean;
}

type Segment = {
  type: "text" | "code" | "mermaid" | "html";
  content: string;
  lang?: string;
};

const parseMessage = (content: string): Segment[] => {
  // 🔹 keep your cleanup
  content = content.replace(/\\\\/g, "\\");
  content = content.replace(/\\n/g, "\n");
  content = content
    .replace(/---START---\n?/g, "")
    .replace(/---END---\n?/g, "")
    .replace(/CODE START\n?/g, "")
    .replace(/CODE END\n?/g, "")
    .trim();

  // 🔹 detect code fences ```lang ... ```
  const regex = /```(\w+)?\n([\s\S]*?)```/g;
  const result: Segment[] = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(content)) !== null) {
    // text before the code block
    if (match.index > lastIndex) {
      result.push({
        type: "text",
        content: content.slice(lastIndex, match.index).trim(),
      });
    }

    const lang = match[1] || "plaintext";
    let type: "text" | "code" | "mermaid" | "html" = "code";

    if (lang === "mermaid") {
      type = "mermaid";
    } else if (lang === "html") {
      type = "html";
    }

    result.push({
      type,
      content: match[2].trim(),
      lang,
    });

    lastIndex = regex.lastIndex;
  }

  // text after last block
  if (lastIndex < content.length) {
    result.push({
      type: "text",
      content: content.slice(lastIndex).trim(),
    });
  }

  return result.filter((seg) => seg.content.length > 0);
};
const markdownComponents: Components = {
  // All links open in a new tab with a small external-link icon
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="md-link"
    >
      {children}
      <ExternalLink className="md-link-icon" aria-hidden />
    </a>
  ),
  h1: ({ children }) => (
    <h1 className="text-3xl font-extrabold tracking-tight mt-6 mb-3 text-red-200">
      {children}
    </h1>
  ),

  h2: ({ children }) => (
    <h2 className="text-2xl font-bold tracking-tight mt-6 mb-3 text-red-100 border-b border-gray-300 pb-2">
      {children}
    </h2>
  ),

  h3: ({ children }) => (
    <h3 className="text-xl font-bold mt-5 mb-2 text-red-100">{children}</h3>
  ),
  p: ({ children }) => (
    <p className="text-[20px] leading-7 my-3 text-red-100">{children}</p>
  ),

  ul: ({ children }) => (
    <ul className="list-disc pl-6 my-3 space-y-2">{children}</ul>
  ),

  ol: ({ children }) => (
    <ol className="list-decimal pl-6 my-3 space-y-2">{children}</ol>
  ),

  li: ({ children }) => <li className="text-[18px] leading-7">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-bold text-gray-950">{children}</strong>
  ),
};

export default function MessageBubble({ content, isUser }: MessageBubbleProps) {
  const { user } = useUser();
  const segments = parseMessage(content);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-center"}`}>
      <div
        className={`rounded-2xl px-4 py-2.5 max-w-[85%] md:max-w-[75%] shadow-sm ring-1 ring-inset relative ${
          isUser
            ? "bg-gray-900 text-black rounded-br-none ring-red-100"
            : "bg-black text-gray-200 rounded-bl-none ring-gray-200"
        }`}
      >
        <div className="text-[15px] leading-relaxed space-y-3">
          {segments.map((seg, i) => {
            if (seg.type === "mermaid") {
              return <MermaidChart key={i} code={seg.content} />;
            }

            if (seg.type === "html") {
              return (
                <iframe
                  key={i}
                  srcDoc={seg.content}
                  className="w-full h-[500px] border border-gray-300 rounded-lg bg-white"
                  sandbox="allow-scripts"
                  title={`circuit-${i}`}
                />
              );
            }

            if (seg.type === "code") {
              return (
                <pre
                  key={i}
                  className="bg-black text-purple-200 p-3 rounded-lg overflow-x-auto text-sm font-mono"
                >
                  <code>{seg.content}</code>
                </pre>
              );
            }

            // Render text segments with Markdown
            return (
              <div
                key={i}
                className="prose prose-base max-w-none
prose-headings:font-extrabold prose-headings:text-red-200 prose-headings:tracking-tight
prose-h1:text-2xl prose-h1:mt-4 prose-h1:mb-2 prose-h1:text-red-100 
prose-h2:text-xl  prose-h2:mt-5 prose-h2:mb-2 prose-h2:pb-1 prose-h2:border-b prose-h2:border-gray-300 prose-h2:text-red-200
prose-h3:text-lg  prose-h3:mt-3 prose-h3:mb-1
prose-p:my-2 prose-p:leading-relaxed prose-p:text-[16px]
prose-strong:font-bold prose-strong:text-gray-900
prose-em:italic
prose-ul:my-2 prose-ul:list-disc prose-ul:pl-5
prose-ol:my-2 prose-ol:list-decimal prose-ol:pl-5
prose-li:my-1 prose-li:text-[16px]
prose-a:text-blue-600 prose-a:underline hover:prose-a:text-blue-800
prose-code:bg-gray-800 prose-code:text-purple-300 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-mono
prose-blockquote:border-l-4 prose-blockquote:border-gray-400 prose-blockquote:pl-4 prose-blockquote:italic
"
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={markdownComponents}
                >
                  {seg.content}
                </ReactMarkdown>
              </div>
            );
          })}
        </div>

        <div
          className={`absolute bottom-0 ${
            isUser
              ? "right-0 translate-x-1/2 translate-y-1/2"
              : "left-0 -translate-x-1/2 translate-y-1/2"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full border-2 ${
              isUser ? "bg-white border-black" : "bg-red-100 border-black"
            } flex items-center justify-center shadow-sm`}
          >
            {isUser ? (
              <Avatar className="h-7 w-7">
                <AvatarImage src={user?.imageUrl} className="rounded-full" />
                <AvatarFallback>
                  {user?.firstName?.charAt(0)} {user?.lastName?.charAt(0)}
                </AvatarFallback>
              </Avatar>
            ) : (
              <Cat className="h-5 w-5 text-black" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
