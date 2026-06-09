import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

interface MarkdownMessageProps {
  content: string;
  className?: string;
}

export function MarkdownMessage({ content, className }: MarkdownMessageProps) {
  return (
    <div className={cn("prose prose-invert prose-sm max-w-none", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
        // Headings
        h1: ({ children }) => (
          <h1 className="text-2xl font-semibold mb-4 mt-6 text-foreground border-b border-border/30 pb-2">
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-xl font-semibold mb-3 mt-5 text-foreground">
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-lg font-semibold mb-2 mt-4 text-foreground">
            {children}
          </h3>
        ),
        h4: ({ children }) => (
          <h4 className="text-base font-semibold mb-2 mt-3 text-foreground">
            {children}
          </h4>
        ),

        // Paragraphs
        p: ({ children }) => (
          <p className="mb-4 leading-relaxed text-foreground/90 last:mb-0">
            {children}
          </p>
        ),

        // Lists
        ul: ({ children }) => (
          <ul className="mb-4 ml-5 space-y-1.5 list-none">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="mb-4 ml-5 space-y-1.5 list-none counter-reset-[item]">
            {children}
          </ol>
        ),
        li: ({ children, node, ...props }: any) => {
          const isOrdered = node?.parent?.tagName === 'ol';
          return (
            <li className="leading-relaxed text-foreground/90 pl-0 flex gap-2.5 items-start" {...props}>
              <span className="text-primary/70 shrink-0 font-medium text-sm mt-0.5">
                {isOrdered ? '•' : '•'}
              </span>
              <span className="flex-1">{children}</span>
            </li>
          );
        },

        // Code blocks
        code: ({ inline, className, children, ...props }: any) => {
          const match = /language-(\w+)/.exec(className || "");
          return !inline ? (
            <div className="relative group my-4">
              {match && (
                <div className="absolute top-2 right-2 px-2 py-1 text-xs font-mono text-muted-foreground/70 bg-background/50 rounded border border-border/30">
                  {match[1]}
                </div>
              )}
              <pre className="bg-muted/30 border border-border/40 rounded-lg p-4 overflow-x-auto">
                <code className={cn("text-sm font-mono", className)} {...props}>
                  {children}
                </code>
              </pre>
            </div>
          ) : (
            <code
              className="bg-muted/40 border border-border/30 text-foreground px-1.5 py-0.5 rounded text-sm font-mono"
              {...props}
            >
              {children}
            </code>
          );
        },

        // Blockquotes
        blockquote: ({ children }) => (
          <blockquote className="border-l-4 border-primary/40 pl-4 py-1 my-4 italic text-muted-foreground bg-primary/5 rounded-r">
            {children}
          </blockquote>
        ),

        // Tables
        table: ({ children }) => (
          <div className="my-4 overflow-x-auto">
            <table className="w-full border-collapse border border-border/40 rounded-lg overflow-hidden">
              {children}
            </table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-muted/30">{children}</thead>
        ),
        tbody: ({ children }) => <tbody>{children}</tbody>,
        tr: ({ children }) => (
          <tr className="border-b border-border/30 last:border-b-0 hover:bg-muted/20 transition-colors">
            {children}
          </tr>
        ),
        th: ({ children }) => (
          <th className="px-4 py-3 text-left font-semibold text-foreground border-r border-border/30 last:border-r-0">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="px-4 py-3 text-foreground/90 border-r border-border/30 last:border-r-0">
            {children}
          </td>
        ),

        // Links
        a: ({ children, href }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 underline underline-offset-2 decoration-primary/30 hover:decoration-primary/60 transition-colors"
          >
            {children}
          </a>
        ),

        // Horizontal rule
        hr: () => (
          <hr className="my-6 border-t border-border/30" />
        ),

        // Strong/Bold
        strong: ({ children }) => (
          <strong className="font-semibold text-foreground">{children}</strong>
        ),

        // Emphasis/Italic
        em: ({ children }) => (
          <em className="italic text-foreground/90">{children}</em>
        ),
      }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
