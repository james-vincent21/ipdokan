// Turns a blog post's plain text into readable blocks:
//   - paragraphs are separated by a blank line (single line breaks stay inside the paragraph),
//   - a paragraph starting with "## " is a heading,
//   - a paragraph that is only ![caption](https://…) is a full-width image.
const IMAGE_RE = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/;

export function parseBlogContent(content) {
  return String(content || "").replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean).map((block) => {
    const image = block.match(IMAGE_RE);
    if (image) return { type: "image", caption: image[1].trim(), url: image[2] };
    if (block.startsWith("## ")) return { type: "heading", text: block.slice(3).trim() };
    return { type: "paragraph", lines: block.split("\n") };
  });
}

export function BlogContent({ content }) {
  return <div className="blog-body">{parseBlogContent(content).map((block, index) => {
    if (block.type === "heading") return <h2 key={index}>{block.text}</h2>;
    if (block.type === "image") return <figure key={index}><img src={block.url} alt={block.caption} loading="lazy" />{block.caption && <figcaption>{block.caption}</figcaption>}</figure>;
    return <p key={index}>{block.lines.map((line, lineIndex) => <span key={lineIndex}>{lineIndex > 0 && <br />}{line}</span>)}</p>;
  })}</div>;
}
