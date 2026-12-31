import { getCollection } from 'astro:content';
import type { Index } from '../terminal/files';

// what the terminal can list, read and open. fetched the first time someone uses it
export async function GET() {
  const posts = (await getCollection('writing', ({ data }) => !data.draft))
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
    .map(({ id, data }) => ({
      id, title: data.title, description: data.description, date: data.pubDate.toISOString().slice(0, 10),
    }));
  const projects = (await getCollection('projects', ({ data }) => !data.draft))
    .sort((a, b) => a.data.order - b.data.order)
    .map(({ id, data }) => ({
      id, name: data.name, tagline: data.tagline, year: data.year, status: data.status,
    }));
  return Response.json({ posts, projects } satisfies Index);
}
