import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function MarkdownContent({ source }) {
  return <div className="markdown-content"><ReactMarkdown skipHtml remarkPlugins={[remarkGfm]}>{source}</ReactMarkdown></div>;
}
