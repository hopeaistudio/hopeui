// SPDX-License-Identifier: MIT
import type { RouterAdapter, RouterLinkProps } from '@hopeui/ui';
import * as React from 'react';
import { Link as ReactRouterLink, useLocation, useNavigate, useSearchParams } from 'react-router';

const EXTERNAL_PROTOCOL_RE = /^(?:https?:|mailto:|tel:)/i;

const ReactRouterAdapterLink = React.forwardRef<HTMLAnchorElement, RouterLinkProps>(
  function ReactRouterAdapterLink({ to, replace, children, ...props }, ref) {
    if (EXTERNAL_PROTOCOL_RE.test(to) || to.startsWith('#')) {
      return (
        <a ref={ref} href={to} {...props}>
          {children}
        </a>
      );
    }

    return (
      <ReactRouterLink ref={ref} to={to} replace={replace} {...props}>
        {children}
      </ReactRouterLink>
    );
  },
);
ReactRouterAdapterLink.displayName = 'ReactRouterAdapterLink';

function useRouterPathname(): string {
  return useLocation().pathname;
}

function useRouterNavigate(): (to: string, options?: { replace?: boolean }) => void {
  const navigate = useNavigate();
  return React.useCallback(
    (to: string, options?: { replace?: boolean }) => {
      void navigate(to, { replace: options?.replace });
    },
    [navigate],
  );
}

function useRouterSearchParams(): [URLSearchParams, (next: URLSearchParams) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const updateSearchParams = React.useCallback(
    (next: URLSearchParams) => {
      setSearchParams(next, { replace: true });
    },
    [setSearchParams],
  );
  return [searchParams, updateSearchParams];
}

export const reactRouterAdapter: RouterAdapter = {
  Link: ReactRouterAdapterLink,
  usePathname: useRouterPathname,
  useNavigate: useRouterNavigate,
  useSearchParams: useRouterSearchParams,
};
