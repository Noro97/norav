import { withDefaults } from '../../content';
import { SectionHead } from '../../section-head';

export const DEFAULTS = {
  headGlyph: '✎',
  headLabel: 'Field notes — recent writing',
  title: 'Three pieces',
  titleAccent: 'worth your time',
  titleTail: '.',
  readLabel: 'Read essay',
  posts: [
    { date: 'Apr 2026', reads: '8 min', title: 'Why I stopped charging hourly', excerpt: "After eight years of design contracts, the hourly model finally broke. Here's what replaced it.", href: '' },
    { date: 'Feb 2026', reads: '12 min', title: 'Motion grammar for product teams', excerpt: 'A short manual for designers and engineers who want their interfaces to feel intentional in motion.', href: '' },
    { date: 'Dec 2025', reads: '5 min', title: 'The brief that wrote itself', excerpt: 'Anatomy of a Slack message that turned into a six-month engagement and a Webby.', href: '' },
  ],
};

export function Writing({ accent, content, first }) {
  const c = withDefaults(DEFAULTS, content);
  // One level under the section's title, which is the page's H1 when it opens the page.
  const CardHeading = first ? 'h2' : 'h3';
  return (
    <section className="writing" data-screen-label="Writing">
      <SectionHead
        accent={accent}
        lead={c.headGlyph}
        label={c.headLabel}
        title={c.title}
        titleAccent={c.titleAccent}
        titleTail={c.titleTail}
        heading={first ? 'h1' : 'h2'}
      />
      {c.posts.length === 0 && c.emptyText ? (
        <p className="writing-empty">{c.emptyText}</p>
      ) : (
      // As many columns as cards, up to three: one post is not a third of a row
      // beside two empty panels.
      <div className="writing-grid" style={{ '--writing-cols': Math.min(c.posts.length, 3) || 1 }}>
        {c.posts.map((p, i) => (
          // No link yet is a card that does not pretend to be one: without an
          // address, clicking it would scroll to the top of the page.
          <a
            key={i}
            href={p.href || undefined}
            className="post"
            {...(p.href ? {} : { onClick: (e) => e.preventDefault() })}
          >
            <div className="post-meta">
              <span>{p.date}</span><span className="dot-sep">·</span><span>{p.reads}</span>
            </div>
            <CardHeading>{p.title}</CardHeading>
            {p.cover && (
              <img
                key={p.cover.src}
                className="post-cover"
                src={p.cover.src}
                alt=""
                width={p.cover.width}
                height={p.cover.height}
                loading="lazy"
                decoding="async"
                onError={(e) => { e.currentTarget.hidden = true; }}
              />
            )}
            <p>{p.excerpt}</p>
            <div className="post-link">
              {c.readLabel} <span>→</span>
            </div>
          </a>
        ))}
      </div>
      )}
    </section>
  );
}
