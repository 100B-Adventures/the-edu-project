export const keywordMapKeys = {
  all: ['keyword-map'] as const,
  graph: () => [...keywordMapKeys.all, 'graph'] as const,
  related: (pageId: number) =>
    [...keywordMapKeys.all, 'related', pageId] as const,
  extraction: (runId: number) =>
    [...keywordMapKeys.all, 'extraction', runId] as const,
  latestExtraction: (pageId: number, versionId?: number) =>
    [
      ...keywordMapKeys.all,
      'latest-extraction',
      pageId,
      versionId ?? 'base',
    ] as const,
};
