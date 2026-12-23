/** Read public statistics using the authenticated GitHub CLI or GH_TOKEN. */
import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

export type Stats = {
  repos: number;
  stars: number;
  commits: number;
  prs: number;
  issues: number;
  contributed: number;
  languages: Record<string, number>;
};

type Repository = {
  name: string;
  isFork: boolean;
  stargazerCount: number;
  languages: {
    pageInfo: { hasNextPage: boolean };
    edges: { size: number; node: { name: string } }[];
  };
};

type Result = {
  user: {
    login: string;
    repositoriesContributedTo: { totalCount: number };
    repositories: {
      pageInfo: { endCursor: string | null; hasNextPage: boolean };
      totalCount: number;
      nodes: Repository[];
    };
  };
  prs: { issueCount: number };
  issues: { issueCount: number };
};

const LOGIN = 'dsfg73791';
const run = promisify(execFile);
const query = `
query($login: String!, $cursor: String, $prs: String!, $issues: String!) {
  user(login: $login) {
    login
    repositoriesContributedTo(
      first: 1, privacy: PUBLIC,
      contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]
    ) { totalCount }
    repositories(
      first: 50, after: $cursor, ownerAffiliations: [OWNER], privacy: PUBLIC,
      orderBy: {field: NAME, direction: ASC}
    ) {
      pageInfo { endCursor hasNextPage }
      totalCount
      nodes {
        name isFork stargazerCount
        languages(first: 100) {
          pageInfo { hasNextPage }
          edges { size node { name } }
        }
      }
    }
  }
  prs: search(type: ISSUE, first: 1, query: $prs) { issueCount }
  issues: search(type: ISSUE, first: 1, query: $issues) { issueCount }
}`;

async function api<T>(...args: string[]): Promise<T> {
  // Never replace good cards with zeros after a partial response.
  let env = process.env;
  for (let attempt = 0; ; attempt++) {
    try {
      const { stdout } = await run('gh', ['api', '--hostname', 'github.com', ...args], {
        env, timeout: 30_000, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8', windowsHide: true,
      });
      const response = JSON.parse(stdout);
      if (response.errors?.length || response.incomplete_results) {
        throw new Error('Incomplete GitHub response');
      }
      return response;
    } catch (error) {
      if (attempt >= 2) throw error;
      // Retry interrupted HTTP/2 connections over HTTP/1.1 for this gh process only.
      if (error instanceof Error && /\bEOF\b/.test(error.message) && !env.GODEBUG) {
        env = { ...env, GODEBUG: 'http2client=0' };
      }
      await delay(1000 * 2 ** attempt);
    }
  }
}

function count(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid GitHub count');
  return n;
}

export async function fetchStats(): Promise<Stats> {
  const author = `author:${LOGIN} is:public`;
  const args = [
    'graphql', '-f', 'query=' + query, '-f', 'login=' + LOGIN,
    '-f', `prs=${author} is:pr`, '-f', `issues=${author} is:issue`,
  ];
  const { data } = await api<{ data: Result }>(...args);
  const { user } = data;
  if (user.login.toLowerCase() !== LOGIN) throw new Error('Account mismatch');
  let page = user.repositories;
  const expected = count(page.totalCount);
  const seen = new Set<string>();
  const languages = new Map<string, number>();
  let stars = 0;

  function addBytes(language: string, bytes: number) {
    if (!language) throw new Error('Missing language name');
    languages.set(language, count((languages.get(language) ?? 0) + count(bytes)));
  }

  while (true) {
    if (page.totalCount !== expected) throw new Error('Repository count changed during refresh');
    for (const repo of page.nodes) {
      const { name } = repo;
      if (typeof name !== 'string' || !/^[A-Za-z0-9_.-]{1,100}$/.test(name) || name === '.' || name === '..') {
        throw new Error('Invalid GitHub repository name');
      }
      if (seen.has(name)) throw new Error('Duplicate repository during refresh');
      seen.add(name);
      stars += count(repo.stargazerCount);
      // Include all public repositories in stars but exclude forks and this profile from languages.
      if (repo.isFork || name.toLowerCase() === LOGIN) continue;
      if (repo.languages.pageInfo.hasNextPage) {
        const all = await api<Record<string, number>>(`repos/${LOGIN}/${name}/languages`);
        for (const [lang, bytes] of Object.entries(all)) addBytes(lang, bytes);
      } else {
        for (const edge of repo.languages.edges) addBytes(edge.node.name, edge.size);
      }
    }
    const { hasNextPage, endCursor } = page.pageInfo;
    if (!hasNextPage) break;
    if (!endCursor || !page.nodes.length || seen.size >= expected) throw new Error('Invalid repository page');
    const next = await api<{ data: Result }>(...args, '-f', 'cursor=' + endCursor);
    if (next.data.user.login.toLowerCase() !== LOGIN) throw new Error('Account mismatch');
    page = next.data.user.repositories;
  }
  if (seen.size !== expected) throw new Error('Repository list changed during refresh');

  const search = new URLSearchParams({ q: author, per_page: '1' });
  const commits = await api<{ total_count: number }>('search/commits?' + search);
  return {
    repos: expected,
    stars: count(stars),
    commits: count(commits.total_count),
    prs: count(data.prs.issueCount),
    issues: count(data.issues.issueCount),
    contributed: count(user.repositoriesContributedTo.totalCount),
    languages: Object.fromEntries([...languages].sort((a, b) => b[1] - a[1])),
  };
}

if (import.meta.main) {
  console.log(JSON.stringify(await fetchStats(), null, 2));
}
