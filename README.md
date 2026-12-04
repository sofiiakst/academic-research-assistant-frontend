This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

# Luna AI Research Assistant

A full-stack AI-powered research assistant that analyses multiple academic PDFs,
finds supporting and conflicting evidence from external sources, and generates
structured research reports. The application also includes an interactive chatbot that allows users to view a PDF alongside a chat interface and ask questions about its contents in real time.
# How the app helps the student writing a thesis
After the multipdf analysis is done these are the important sections that will be generated (saving the student hours of work, reading and trying to understand the material in depth while extracting key insights and searching for open problems themselves):

- Overview providing connections between papers if they exist
- Key claims by paper
- Gaps and open problems per paper , stated by the authors or implied 
- Explaining how the papers relate to each other, by one paper addressing or solving an open problem of another (if true in the provided papers)
- Finding more external sources of information (arxiv or pubmed) for the student, based on the open problems that none of the provided papers have solved.
- A conclusion summarizing the key insights , most important problems, and suggested directions for further research

Live Demo:
https://academic-research-assistant-frontend.onrender.com

Architecture:
Clerk → Frontend → FastAPI → LangGraph → OpenAI → Convex

Features

- Multi-PDF upload
- AI chat side by side with pdfs
- Research report generation
- External source retrieval
- Streaming responses
- Authentication

Tech Stack

- Next.js
- FastAPI
- LangGraph
- Convex
- OpenAI
- Tailwind
- Clerk

- ![General Diagram](./diagram-white-bg%20.png)
- https://github.com/user-attachments/assets/a8240e36-4edb-4b66-b7f2-070eab548eee
- https://github.com/user-attachments/assets/58045cfe-aae1-4e0f-ad29-551311693999
