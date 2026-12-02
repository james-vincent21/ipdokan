import mongoose from "mongoose";

// Blog posts written in the admin panel. `content` is plain text: paragraphs are separated by a blank
// line, a paragraph starting with "## " is a heading, and a paragraph that is only ![caption](url) is an image.
const blogSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
  excerpt: { type: String, default: "", trim: true, maxlength: 400 },
  coverImage: { type: String, default: "", trim: true, maxlength: 1000 },
  content: { type: String, required: true, maxlength: 100000 },
  published: { type: Boolean, default: true },
  publishedAt: { type: Date, default: null },
  authorEmail: { type: String, default: "", lowercase: true, trim: true },
  updatedBy: { type: String, default: "", lowercase: true, trim: true },
}, { timestamps: true });

blogSchema.index({ published: 1, publishedAt: -1 });

export const Blog = mongoose.models.Blog || mongoose.model("Blog", blogSchema);
