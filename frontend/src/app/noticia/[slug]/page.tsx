import { supabase } from '@/lib/supabaseClient';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ArticleClient from './ArticleClient';
import { publicAuthorName } from '@/lib/byline';
import { jsonLdScript } from '@/lib/jsonLd';
import { safeEditorialImageUrl } from '@/lib/media';
import { buildArticleSeoTitle } from '@/lib/seoTitle';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 300

export async function generateMetadata(
  { params }: PageProps
): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await supabase
    .from('news')
    .select('title, summary, excerpt, image_url, slug, category, author, published_at, tags')
    .eq('status', 'published')
    .eq('slug', slug)
    .single();

  if (!data) {
    return { title: 'Noticia no encontrada | NEXUS News', robots: { index: false, follow: false } };
  }

  const url = `https://www.nexusnews.info/noticia/${data.slug}`;
  const imageUrl = safeEditorialImageUrl(data.image_url);
  const description = String(data.summary || data.excerpt || data.title).replace(/\s+/g, ' ').trim().slice(0, 160);

  return {
    // Short display title for search snippets; the article H1, Open Graph and NewsArticle headline stay unchanged.
    title: { absolute: buildArticleSeoTitle(data.title) },
    description,
    alternates: { canonical: url },
    keywords: data.tags && data.tags.length > 0 ? data.tags : undefined,
    authors: [{ name: publicAuthorName(data.author) }],
    openGraph: {
      type: 'article',
      locale: 'es_CO',
      title: data.title,
      description,
      url,
      siteName: 'NEXUS News',
      publishedTime: data.published_at,
      authors: [publicAuthorName(data.author)],
      section: data.category || undefined,
      tags: data.tags || undefined,
      images: imageUrl ? [{ url: imageUrl, width: 1200, height: 630, alt: data.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: data.title,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const { data: news } = await supabase
    .from('news')
    .select('*')
    .eq('status', 'published')
    .eq('slug', slug)
    .single();

  if (!news) notFound();

  // dateModified: solo se usa updated_at si REALMENTE existe y es distinto
  // de published_at -- nunca se "refresca" una fecha artificialmente
  // (sección 12 del pedido).
  const dateModified = news.updated_at && news.updated_at !== news.published_at ? news.updated_at : news.published_at;
  const imageUrl = safeEditorialImageUrl(news.image_url);
  // Do not serialize a third-party image URL into the client payload either.
  const safeNews = { ...news, image_url: imageUrl };
  const authorName = publicAuthorName(news.author);
  const authorEntity = authorName === 'NEXUS News'
    ? { '@type': 'Organization', name: authorName, url: 'https://www.nexusnews.info/about' }
    : {
        '@type': 'Person',
        name: authorName,
        ...(authorName === 'Danilo Bustillo'
          ? { url: 'https://www.nexusnews.info/equipo/danilo-bustillo' }
          : {}),
      };

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    inLanguage: 'es-CO',
    isAccessibleForFree: true,
    headline: news.title,
    description: news.summary || news.excerpt || undefined,
    image: imageUrl ? [{ '@type': 'ImageObject', url: imageUrl, caption: news.title }] : undefined,
    datePublished: news.published_at,
    dateModified,
    // The newsroom is an Organization, not a fictitious Person. Named authors remain Persons.
    author: authorEntity,
    citation: news.source_url ? [news.source_url] : undefined,
    publisher: {
      '@type': 'NewsMediaOrganization',
      '@id': 'https://www.nexusnews.info/#organization',
      name: 'NEXUS News',
      url: 'https://www.nexusnews.info',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.nexusnews.info/brand/nexus-symbol.svg',
      },
    },
    articleSection: news.category || undefined,
    keywords: news.tags && news.tags.length > 0 ? news.tags.join(', ') : undefined,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://www.nexusnews.info/noticia/${news.slug}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />
      <ArticleClient news={safeNews} />
    </>
  );
}
