import { getStore } from '@netlify/blobs'
import type { Config, Context } from '@netlify/functions'

interface BlogPost {
  slug: string
  title: string
  excerpt: string
  content: string
  author: string
  createdAt: string
  updatedAt: string
  published: boolean
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function jsonResponse(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export default async (req: Request, context: Context) => {
  const store = getStore({ name: 'blog-posts', consistency: 'strong' })
  const url = new URL(req.url)
  const slug = context.params?.slug

  // GET /api/posts - list all posts
  // GET /api/posts/:slug - get single post
  if (req.method === 'GET') {
    if (slug) {
      const post = await store.get(`post:${slug}`, { type: 'json' }) as BlogPost | null
      if (!post) {
        return jsonResponse({ error: 'Post not found' }, 404)
      }
      return jsonResponse(post)
    }

    // List all posts
    const { blobs } = await store.list({ prefix: 'post:' })
    const posts: BlogPost[] = []
    for (const blob of blobs) {
      const post = await store.get(blob.key, { type: 'json' }) as BlogPost
      if (post) posts.push(post)
    }

    // Sort by createdAt descending
    posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    // If query param ?published=true, filter to published only
    const publishedOnly = url.searchParams.get('published')
    if (publishedOnly === 'true') {
      return jsonResponse(posts.filter((p) => p.published))
    }

    return jsonResponse(posts)
  }

  // POST /api/posts - create a new post
  if (req.method === 'POST') {
    const body = await req.json() as Partial<BlogPost>
    if (!body.title || !body.content) {
      return jsonResponse({ error: 'Title and content are required' }, 400)
    }

    const slug = slugify(body.title)
    const now = new Date().toISOString()

    const post: BlogPost = {
      slug,
      title: body.title,
      excerpt: body.excerpt || body.content.substring(0, 160) + '...',
      content: body.content,
      author: body.author || 'RestedMind Media',
      createdAt: now,
      updatedAt: now,
      published: body.published ?? false,
    }

    await store.setJSON(`post:${slug}`, post)
    return jsonResponse(post, 201)
  }

  // PUT /api/posts/:slug - update a post
  if (req.method === 'PUT' && slug) {
    const existing = await store.get(`post:${slug}`, { type: 'json' }) as BlogPost | null
    if (!existing) {
      return jsonResponse({ error: 'Post not found' }, 404)
    }

    const body = await req.json() as Partial<BlogPost>
    const updated: BlogPost = {
      ...existing,
      title: body.title ?? existing.title,
      excerpt: body.excerpt ?? existing.excerpt,
      content: body.content ?? existing.content,
      author: body.author ?? existing.author,
      published: body.published ?? existing.published,
      updatedAt: new Date().toISOString(),
    }

    // If title changed, re-slug and remove old entry
    const newSlug = body.title ? slugify(body.title) : slug
    if (newSlug !== slug) {
      await store.delete(`post:${slug}`)
      updated.slug = newSlug
    }

    await store.setJSON(`post:${newSlug}`, updated)
    return jsonResponse(updated)
  }

  // DELETE /api/posts/:slug - delete a post
  if (req.method === 'DELETE' && slug) {
    await store.delete(`post:${slug}`)
    return jsonResponse({ success: true })
  }

  return jsonResponse({ error: 'Method not allowed' }, 405)
}

export const config: Config = {
  path: ['/api/posts', '/api/posts/:slug'],
}
