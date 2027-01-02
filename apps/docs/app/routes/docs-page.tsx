// SPDX-License-Identifier: MIT
import { useFumadocsLoader } from 'fumadocs-core/source/client';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import { ContrastWorkbench } from '../components/contrast-workbench';
import { HeaderThemeBar } from '../components/header-theme-bar';
import { AiShowcase, ShellShowcase, UiBilingualPlayground } from '../components/live-playground';
import { baseLayoutOptions } from '../lib/layout-options';
import { docs, source } from '../lib/source';
import type { Route } from './+types/docs-page';

const mdxComponents = {
  ...defaultMdxComponents,
  ContrastWorkbench,
  UiBilingualPlayground,
  ShellShowcase,
  AiShowcase,
};

function extractTocText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTocText).join('');
  }
  if (node && typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: unknown } }).props;
    if (props && 'children' in props) {
      return extractTocText(props.children);
    }
  }
  return '';
}

function serializeToc(
  toc: ReadonlyArray<{ title: unknown; url: string; depth: number }>,
): Array<{ title: string; url: string; depth: number }> {
  return toc.map((item) => ({
    title: extractTocText(item.title),
    url: item.url,
    depth: item.depth,
  }));
}

export async function loader({ params }: Route.LoaderArgs) {
  const slugs = (params['*'] ?? '').split('/').filter(Boolean);
  const page = source.getPage(slugs);
  if (!page) {
    throw new Response('Not Found', { status: 404 });
  }

  return {
    path: page.path,
    title: page.data.title,
    description: page.data.description ?? '',
    toc: serializeToc(page.data.toc),
    pageTree: await source.serializePageTree(source.getPageTree()),
  };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const pageTitle = loaderData?.title ? `${loaderData.title} - HopeUI` : 'Documentation - HopeUI';
  const pageDescription =
    loaderData?.description || 'HopeUI interactive documentation and component reference.';
  return [
    { title: pageTitle },
    {
      name: 'description',
      content: pageDescription,
    },
  ];
}

export default function DocsPageRoute({ loaderData }: Route.ComponentProps) {
  const { pageTree } = useFumadocsLoader(loaderData);
  const clientPage = docs.client().getPage(loaderData.path);
  const Content = clientPage?.body;

  return (
    <DocsLayout
      {...baseLayoutOptions()}
      tree={pageTree}
      sidebar={{
        banner: (
          <div className="mb-2">
            <HeaderThemeBar compact />
          </div>
        ),
      }}
    >
      <DocsPage toc={loaderData.toc}>
        <DocsTitle>{loaderData.title}</DocsTitle>
        {loaderData.description ? (
          <DocsDescription>{loaderData.description}</DocsDescription>
        ) : null}
        <DocsBody>{Content ? <Content components={mdxComponents} /> : null}</DocsBody>
      </DocsPage>
    </DocsLayout>
  );
}
