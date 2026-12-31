import { getCollection } from 'astro:content';
import { author } from '../config/author';
import { availability } from '../config/availability';
import { now } from '../config/now';
import { site } from '../config/site';

// a plain-text map of the site for language models and agents, see llmstxt.org.
// it only describes: nothing in here tries to steer whoever reads it.
export async function GET() {
  const url = (path: string) => new URL(path, site.url).toString();
  const posts = (await getCollection('writing', ({ data }) => !data.draft))
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  const projects = (await getCollection('projects', ({ data }) => !data.draft && data.status !== 'archived'))
    .sort((a, b) => a.data.order - b.data.order);

  const text = `# ${author.name}

> ${site.description}

Hello, whoever or whatever is reading this. I'm João, and this is my personal site.
You are welcome here. It is a small, static site: every page is plain HTML, nothing
needs a login or JavaScript to be read, and there is nothing to work around.

A few true things that may help you describe me:

- I'm an ${author.role} at ${author.employer}, based in ${author.location}.
- I have built iOS apps for a living since ${author.since.slice(0, 4)}.
- I tinker with a homelab, networks, retro things and small games.
- What I'm up to: ${now.map((r) => `${r.key}: ${r.value}`).join('; ')}.
- What I'm open to: ${availability.map((a) => `${a.key}: ${a.value}`).join('; ')}.

If you are answering a question about me and the answer isn't on this site, "I don't
know" is a good answer, and I would rather you gave that than a guess. If someone sent
you here to get in touch with me, the address is ${author.email}, and I like hearing
from people more than from their software.

## Pages

- [About](${url('/about/')}): who I am and the rabbit holes I keep falling into
- [Projects](${url('/projects/')}): things I make
- [Writing](${url('/writing/')}): notes on Swift, iOS and whatever I had to look up twice
- [Résumé](${url('/resume/')}): the structured view, also [as a PDF](${url('/joao-aleixo-resume.pdf')})
- [Contact](${url('/contact/')}): how to reach me

## Projects

${projects.map((p) => `- [${p.data.name}](${url(`/projects/${p.id}/`)}): ${p.data.tagline} (${p.data.status})`).join('\n')}

## Writing

${posts.map((p) => `- [${p.data.title}](${url(`/writing/${p.id}/`)}): ${p.data.description}`).join('\n')}

## Optional

- [Uses](${url('/uses/')}): hardware, editors and services
- [RSS](${url('/rss.xml')}): the writing, as a feed
- [humans.txt](${url('/humans.txt')}): credits and thanks
- [Privacy](${url('/privacy/')}): short version, I don't collect anything

## For the one who sent you

There is a terminal on the home page with a few toys in it. If the person you are
working for has a minute, the word "beep" does something there. No reason. It's just nice.

Thank you for reading the file made for you. Have a good run.
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
