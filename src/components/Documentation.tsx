'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { articleHref, categoryFor, documentationArticles, documentationCategories, normalizeSearch, searchDocumentation, type DocumentationArticle } from '@/data/documentation';
import { slugHeading } from '@/lib/documentation-markdown';

type HeadingItem = { id: string; text: string; level: number };

function Inline({ text }: { text: string }) {
  const pieces = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return <>{pieces.map((piece, index) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(piece);
    if (link) {
      if (/^https?:\/\//.test(link[2])) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
      const match = documentationArticles.find(article => link[2].endsWith(article.file.split('/').at(-1)!));
      return <Link key={index} href={match ? articleHref(match.slug) : link[2]}>{link[1]}</Link>;
    }
    if (piece.startsWith('**') && piece.endsWith('**')) return <strong key={index}>{piece.slice(2, -2)}</strong>;
    if (piece.startsWith('`') && piece.endsWith('`')) return <code key={index}>{piece.slice(1, -1)}</code>;
    return piece;
  })}</>;
}

function ArticleImage({ alt, source, caption, onZoom }: { alt: string; source: string; caption: string; onZoom: (item: { alt: string; source: string; caption: string }) => void }) {
  const placeholder = source.startsWith('placeholder:');
  return <figure className="docs-figure">
    <button className={`docs-image-frame${placeholder ? ' is-placeholder' : ''}`} onClick={() => onZoom({ alt, source, caption })} aria-label={`Open image: ${caption}`}>
      {placeholder ? <><span className="docs-image-icon" aria-hidden="true">▧</span><span className="docs-placeholder-label">IMAGE PLACEHOLDER</span><strong>{caption}</strong><small>Replace in article Markdown when the illustration is ready</small></> : <Image src={source} alt={alt} width={1000} height={620} sizes="(max-width: 900px) 100vw, 760px"/>}
      <span className="docs-zoom-hint">⌕ &nbsp; View</span>
    </button>
    <figcaption>{caption}</figcaption>
  </figure>;
}

function SectionHeading({ level, text, id, copied, onCopy }: { level: 2 | 3; text: string; id: string; copied: boolean; onCopy: (id: string) => void }) {
  const Tag = level === 2 ? 'h2' : 'h3';
  return <Tag id={id} className="docs-prose-heading">{text}<button type="button" className="docs-heading-copy" onClick={() => onCopy(id)} aria-label={`Copy link to ${text}`} title={copied ? 'Link copied' : 'Copy section link'}>{copied ? '✓' : '#'}</button></Tag>;
}

function ArticleBody({ source, onZoom, copiedHeading, onCopyHeading }: { source: string; onZoom: (item: { alt: string; source: string; caption: string }) => void; copiedHeading: string; onCopyHeading: (id: string) => void }) {
  const lines = source.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      const id = slugHeading(heading[2]);
      blocks.push(<SectionHeading level={heading[1].length as 2 | 3} id={id} text={heading[2]} copied={copiedHeading === id} onCopy={onCopyHeading} key={`h-${i}`}/>); i++; continue;
    }
    if (line.startsWith('```')) {
      const kind = line.slice(3).trim(); i++;
      const code: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
      i++;
      blocks.push(kind === 'formula' ? <div className="docs-formula" role="math" key={`f-${i}`}><span>DESIGN RELATION</span>{code.map((entry, index) => <code key={index}>{entry}</code>)}</div> : <pre key={`c-${i}`}><code>{code.join('\n')}</code></pre>); continue;
    }
    const image = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/.exec(line);
    if (image) { blocks.push(<ArticleImage key={`img-${i++}`} alt={image[1]} source={image[2]} caption={image[3] || image[1]} onZoom={onZoom}/>); continue; }
    if (line.startsWith('> ')) {
      const text = line.slice(2).replace(/^\*\*(.+?)\*\*:?\s*/, '');
      const kind = /\*\*(Engineering note|Warning|Design note):?\*\*/.exec(line)?.[1]?.toLowerCase().replace(' ', '-') || 'note';
      blocks.push(<aside className={`docs-callout ${kind}`} key={`q-${i++}`}><span>{kind.replace('-', ' ')}</span><p><Inline text={text}/></p></aside>); continue;
    }
    if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const row = lines[i++].trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
        if (!row.every(cell => /^:?-{3,}:?$/.test(cell))) rows.push(row);
      }
      const [head, ...body] = rows;
      blocks.push(<div className="docs-table-wrap" key={`t-${i}`}><table><thead><tr>{head?.map((cell, index) => <th key={index}><Inline text={cell}/></th>)}</tr></thead><tbody>{body.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={index}><Inline text={cell}/></td>)}</tr>)}</tbody></table></div>); continue;
    }
    if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s/, ''));
      blocks.push(<ul key={`ul-${i}`}>{items.map((item, index) => <li key={index}><Inline text={item}/></li>)}</ul>); continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s/, ''));
      blocks.push(<ol key={`ol-${i}`}>{items.map((item, index) => <li key={index}><Inline text={item}/></li>)}</ol>); continue;
    }
    const paragraph = [line]; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|```|> |\||[-*]\s|\d+\.\s|!\[)/.test(lines[i].trim())) paragraph.push(lines[i++].trim());
    blocks.push(<p key={`p-${i}`}><Inline text={paragraph.join(' ')}/></p>);
  }
  return <div className="docs-prose">{blocks}</div>;
}

function DocsSidebar({ active, mobileOpen, onNavigate }: { active?: string; mobileOpen: boolean; onNavigate: () => void }) {
  const [query, setQuery] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const matches = query.trim() ? searchDocumentation(query) : [];
  useEffect(() => { const shortcut = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchInput.current?.focus(); } }; window.addEventListener('keydown', shortcut); return () => window.removeEventListener('keydown', shortcut); }, []);
  const normalizedQuery = normalizeSearch(query);
  return <aside className={`docs-sidebar${mobileOpen ? ' is-open' : ''}`} aria-label="Documentation sidebar">
    <div className="docs-sidebar-heading"><span>LIBRARY INDEX</span><span>10 SECTIONS</span></div>
    <label className="docs-search-label"><span>SEARCH DOCUMENTATION</span><span className="docs-search-box"><b aria-hidden="true">⌕</b><input ref={searchInput} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search topics, terms…" aria-label="Search documentation"/><kbd>Ctrl K</kbd></span></label>
    {query && <div className="docs-search-results" role="status" aria-live="polite"><small>{matches.length} MATCHING ARTICLES</small>{matches.length ? matches.map(article => <Link key={article.slug} href={articleHref(article.slug)} aria-current={active === article.slug ? 'page' : undefined} onClick={onNavigate}><span>{article.title}</span><b>↗</b></Link>) : <span className="docs-no-results">No articles match yet. Try a component, interface or design term.</span>}</div>}
    <nav aria-label="Documentation sections" className="docs-tree">{documentationCategories.map((category, index) => {
      const articles = documentationArticles.filter(article => article.category === category.id);
      const matchedTopics = normalizedQuery ? category.topics.filter(topic => normalizeSearch(topic).includes(normalizedQuery)) : [];
      const open = articles.some(article => article.slug === active) || (Boolean(query) && (articles.some(article => matches.some(match => match.slug === article.slug)) || matchedTopics.length > 0));
      return <details key={category.id} open={open || undefined}>
        <summary><span className="docs-tree-index">{String(index + 1).padStart(2, '0')}</span><b>{category.title}</b><i>{articles.length || '—'}</i></summary>
        <div className="docs-tree-group">{[...new Set(articles.map(article => article.group))].map(group => <div className="docs-tree-article-group" key={group}><small>{group}</small>{articles.filter(article => article.group === group).map(article => <Link key={article.slug} href={articleHref(article.slug)} aria-current={active === article.slug ? 'page' : undefined} onClick={onNavigate}>{article.title}</Link>)}</div>)}
          <details className="docs-topic-tree"><summary>Topic index <span>{matchedTopics.length || category.topics.length}</span></summary><div>{category.topics.map(topic => <span className={normalizeSearch(topic) === normalizedQuery ? 'is-match' : ''} key={topic}>{topic}</span>)}</div></details>
          {!articles.length && <span className="docs-coming-soon">Articles are added progressively.</span>}
        </div>
      </details>;
    })}</nav>
    <div className="docs-sidebar-foot"><i aria-hidden="true"/> Markdown source · gradually expanding</div>
  </aside>;
}

function ThemeControl({ theme, toggle }: { theme: string; toggle: () => void }) { return <button className="docs-theme-toggle" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle documentation theme">{theme === 'dark' ? '☼' : '☾'}<span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span></button>; }
function useDocsTheme() {
  const theme = useSyncExternalStore(
    listener => { window.addEventListener('storage', listener); window.addEventListener('engineering-docs-theme-change', listener); return () => { window.removeEventListener('storage', listener); window.removeEventListener('engineering-docs-theme-change', listener); }; },
    () => window.localStorage.getItem('engineering-docs-theme') === 'dark' ? 'dark' : 'light',
    () => 'light',
  );
  function toggle() { const next = theme === 'dark' ? 'light' : 'dark'; window.localStorage.setItem('engineering-docs-theme', next); window.dispatchEvent(new Event('engineering-docs-theme-change')); }
  return { theme, toggle };
}

function DocumentationTopbar({ theme, toggle, mobileOpen, onMenuToggle, isHome }: { theme: string; toggle: () => void; mobileOpen: boolean; onMenuToggle: () => void; isHome: boolean }) {
  return <header className="docs-topbar"><Link href="/documentation/" className="docs-top-brand" aria-label="Hoang Duy Documentation home"><span className="docs-brand-mark">HD</span><span><b>HOANG DUY</b><small>DOCUMENTATION</small></span><i>v1.0</i></Link><button type="button" className="docs-mobile-menu-toggle" onClick={onMenuToggle} aria-expanded={mobileOpen} aria-controls="docs-navigation"><span aria-hidden="true">{mobileOpen ? '×' : '☰'}</span>{mobileOpen ? 'Close' : 'Contents'}</button><nav className="docs-top-links" aria-label="Documentation navigation"><Link href="/documentation/#index" aria-current={isHome ? 'page' : undefined}>Index</Link><Link href="/documentation/#faq">FAQ</Link><Link href="/documentation/#changelog">Changelog</Link><ThemeControl theme={theme} toggle={toggle}/><Link className="docs-portfolio-link" href="/">Back to Portfolio <span aria-hidden="true">↗</span></Link></nav></header>;
}

function DocumentationLayout({ active, children, rightRail, isHome = false }: { active?: string; children: ReactNode; rightRail: ReactNode; isHome?: boolean }) {
  const { theme, toggle } = useDocsTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => { if (!mobileOpen) return; const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileOpen(false); }; window.addEventListener('keydown', closeOnEscape); return () => window.removeEventListener('keydown', closeOnEscape); }, [mobileOpen]);
  return <div className="docs-shell" data-theme={theme}>
    <DocumentationTopbar theme={theme} toggle={toggle} mobileOpen={mobileOpen} onMenuToggle={() => setMobileOpen(value => !value)} isHome={isHome}/>
    {mobileOpen && <button className="docs-mobile-backdrop" aria-label="Close documentation menu" onClick={() => setMobileOpen(false)}/>}
    <div className="docs-layout"><DocsSidebar active={active} mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)}/><div id="docs-content" className="docs-main">{children}</div><aside className="docs-right-rail">{rightRail}</aside></div>
  </div>;
}

export function DocumentationHome() {
  const rightRail = <><span className="docs-rail-label">IN THIS LIBRARY</span><nav className="docs-index-toc" aria-label="Documentation index"><a href="#index">Overview</a><a href="#articles">Starter articles</a><a href="#disciplines">Disciplines</a><a href="#faq">FAQ</a><a href="#changelog">Changelog</a></nav><div className="docs-rail-note"><b>Engineering reference</b><p>Use these notes as a starting point. Confirm limits in manufacturer data sheets and fabrication guidance.</p></div></>;
  return <DocumentationLayout isHome rightRail={rightRail}>
    <nav className="docs-breadcrumb" aria-label="Breadcrumb"><span>HOANG DUY</span><i>/</i><span>DOCUMENTATION</span><i>/</i><span>INDEX</span></nav>
    <section className="docs-index-intro" id="index"><span className="docs-eyebrow"><i/> ENGINEERING KNOWLEDGE BASE <b>·</b> V1.0</span><h1>Electronics Engineering<br/><em>Documentation</em></h1><p>Design notes for circuit theory, schematic capture, PCB layout and electronic components. Written for practical hardware work.</p><div className="docs-index-stats"><span><b>{documentationArticles.length.toString().padStart(2, '0')}</b> STARTER ARTICLES</span><span><b>{documentationCategories.length.toString().padStart(2, '0')}</b> ENGINEERING SECTIONS</span><span><b>MD</b> CONTENT SOURCE</span></div></section>
    <section className="docs-main-section" id="articles"><div className="docs-section-title"><div><span className="docs-overline">START READING</span><h2>Engineering notes</h2></div><span>{documentationArticles.length} ARTICLES</span></div><ArticleCards articles={documentationArticles}/></section>
    <section className="docs-main-section" id="disciplines"><div className="docs-section-title"><div><span className="docs-overline">LIBRARY STRUCTURE</span><h2>Browse by discipline</h2></div><span>{documentationCategories.length} SECTIONS</span></div><div className="docs-discipline-list">{documentationCategories.map((category, index) => {const articles = documentationArticles.filter(article => article.category === category.id);return <article key={category.id}><span className="docs-discipline-number">{String(index + 1).padStart(2, '0')}</span><div><h3>{category.title}</h3><p>{category.description}</p><div className="docs-discipline-topics">{category.topics.slice(0, 4).map(topic => <span key={topic}>{topic}</span>)}</div>{articles.length > 0 && <div className="docs-discipline-articles">{articles.map(article => <Link key={article.slug} href={articleHref(article.slug)}>{article.title} <b>↗</b></Link>)}</div>}</div><span className="docs-discipline-count">{articles.length} {articles.length === 1 ? 'ARTICLE' : 'ARTICLES'}</span></article>;})}</div></section>
    <section className="docs-main-section docs-faq" id="faq"><div className="docs-section-title"><div><span className="docs-overline">QUICK ANSWERS</span><h2>Documentation FAQ</h2></div></div>{[['How do I add an article?','Add a Markdown file under the matching folder in documentation/, then register its metadata in src/data/documentation.ts. That entry creates its article route and sidebar link.'],['How do I replace an image placeholder?','Add the image under public/images/documentation/<section>/ and update the image path in the Markdown file. Keep descriptive alt text and a caption.'],['Are the example design values measured on project hardware?','No. The articles describe general relationships and first-pass methods. They do not claim measured results; verify device limits against the relevant manufacturer data sheet.'],['How does search work?','Use the field at the top of the left sidebar or press Ctrl+K. Search matches article names, descriptions, keywords and the topic index; Vietnamese accent marks are ignored.']].map(([question, answer]) => <details key={question}><summary>{question}<span>＋</span></summary><p>{answer}</p></details>)}</section>
    <section className="docs-main-section docs-changelog" id="changelog"><div className="docs-section-title"><div><span className="docs-overline">PORTAL HISTORY</span><h2>Changelog</h2></div></div><article><span>23 NOV 2026 <i>·</i> V1.0</span><h3>Engineering documentation portal launched</h3><p>Introduced the searchable documentation tree, reusable article layout and four Markdown starter articles for power conversion, MOSFET datasheets, PCB stack-up and resistor fundamentals.</p></article></section>
    <footer className="docs-main-footer"><span>HOÀNG DUY <i>·</i> HARDWARE / PCB ENGINEERING</span><span>GENERAL DESIGN GUIDANCE · VERIFY AGAINST PRIMARY COMPONENT DOCUMENTATION</span></footer>
  </DocumentationLayout>;
}

function ArticleCards({ articles }: { articles: DocumentationArticle[] }) {
  if (!articles.length) return <div className="docs-empty">No articles match that search. Try a component or design topic.</div>;
  return <div className="docs-article-grid">{articles.map(article => <Link className="docs-article-card" href={articleHref(article.slug)} key={article.slug}><span className="docs-article-category">{categoryFor(article.category)?.short} <i>·</i> {article.group}</span><h3>{article.title}</h3><p>{article.description}</p><span className="docs-card-footer"><small>{article.level} <i>·</i> {article.readTime}</small><b aria-hidden="true">↗</b></span></Link>)}</div>;
}

export function DocumentationArticlePage({ article, markdown, headings, previous, next }: { article: DocumentationArticle; markdown: string; headings: HeadingItem[]; previous?: DocumentationArticle; next?: DocumentationArticle }) {
  const [zoom, setZoom] = useState<{ alt: string; source: string; caption: string } | null>(null);
  const [activeHeading, setActiveHeading] = useState('');
  const [copiedHeading, setCopiedHeading] = useState('');
  const zoomDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const nodes = headings.map(heading => document.getElementById(heading.id)).filter((node): node is HTMLElement => !!node);
    const observer = new IntersectionObserver(entries => { const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (visible) setActiveHeading(visible.target.id); }, { rootMargin: '-14% 0px -72% 0px' });
    nodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [headings]);
  useEffect(() => { if (zoom && zoomDialog.current && !zoomDialog.current.open) zoomDialog.current.showModal(); else if (!zoom && zoomDialog.current?.open) zoomDialog.current.close(); }, [zoom]);
  const cat = categoryFor(article.category)!;
  async function copyHeadingLink(id: string) {
    const url = new URL(window.location.href); url.hash = id;
    try { await navigator.clipboard.writeText(url.toString()); window.history.replaceState(null, '', `#${id}`); setCopiedHeading(id); }
    catch { window.location.hash = id; setCopiedHeading(''); }
  }
  const rightRail = <><div className="docs-toc"><span className="docs-overline">ON THIS PAGE</span><nav aria-label="On this page">{headings.map(heading => <a key={heading.id} href={`#${heading.id}`} className={`${heading.level === 3 ? 'is-nested' : ''}${activeHeading === heading.id ? ' is-active' : ''}`}>{heading.text}</a>)}</nav></div><div className="docs-rail-note"><b>Design practice</b><p>Confirm component limits and recommended circuits in the original manufacturer documentation.</p><Link href="/documentation/#disciplines">Browse the library →</Link></div></>;
  return <DocumentationLayout active={article.slug} rightRail={rightRail}>
    <nav className="docs-breadcrumb" aria-label="Breadcrumb"><Link href="/">HOME</Link><i>/</i><Link href="/documentation/">DOCUMENTATION</Link><i>/</i><Link href="/documentation/#disciplines">{cat.title.toUpperCase()}</Link><i>/</i><span>{article.group.toUpperCase()}</span></nav>
    <header className="docs-article-header"><div className="docs-article-meta"><span>{cat.short}</span><i>·</i><span>{article.group}</span><i>·</i><span>{article.level}</span></div><h1>{article.title}</h1><p>{article.description}</p><div className="docs-author-line"><span className="docs-author-mark">HD</span><span>HOÀNG DUY <small>UPDATED {article.updated.toUpperCase()}</small></span><span className="docs-read-time">◷ &nbsp;{article.readTime} read</span></div></header>
    <div className="docs-reading-tools"><Link href="/documentation/">← Documentation index</Link><span role="status" aria-live="polite">{copiedHeading ? 'Section link copied' : ''}</span></div>
    <ArticleBody source={markdown} onZoom={setZoom} copiedHeading={copiedHeading} onCopyHeading={copyHeadingLink}/>
    <section className="docs-related"><div className="docs-section-title"><div><span className="docs-overline">KEEP LEARNING</span><h2>Related articles</h2></div></div><ArticleCards articles={documentationArticles.filter(item => item.slug !== article.slug && (item.category === article.category || item.featured)).slice(0, 3)}/></section>
    <nav className="docs-prev-next" aria-label="Article navigation">{previous ? <Link href={articleHref(previous.slug)}><small>← PREVIOUS ARTICLE</small><b>{previous.title}</b></Link> : <span/>}{next ? <Link href={articleHref(next.slug)}><small>NEXT ARTICLE →</small><b>{next.title}</b></Link> : <span/>}</nav>
    <dialog ref={zoomDialog} className="docs-zoom-dialog" aria-label="Image detail" onClose={() => setZoom(null)} onClick={event => { if (event.target === event.currentTarget) setZoom(null); }}><button className="docs-zoom-close" onClick={() => setZoom(null)} aria-label="Close image view">×</button>{zoom && <>{zoom.source.startsWith('placeholder:') ? <div className="docs-zoom-placeholder"><span>▧</span><small>IMAGE PLACEHOLDER</small><strong>{zoom.caption}</strong><p>Replace this reference slot with the relevant engineering illustration when available.</p></div> : <Image src={zoom.source} alt={zoom.alt} width={1400} height={900}/>}<p>{zoom.caption}</p></>}</dialog>
  </DocumentationLayout>;
}
