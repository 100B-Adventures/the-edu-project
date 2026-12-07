import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  CSP_FONT_CDN,
  CSP_R2_HOST,
  CSP_REPORT_ONLY_HEADER,
  buildCspReportOnly,
} from './csp-report-only';

describe('D7-12 CSP Report-Only', () => {
  it('헤더 이름이 Report-Only 이고 차단용 Content-Security-Policy 는 따로 없다', () => {
    expect(CSP_REPORT_ONLY_HEADER.key).toBe('Content-Security-Policy-Report-Only');
    const config = readFileSync(join(process.cwd(), 'next.config.ts'), 'utf8');
    expect(config).toContain('CSP_REPORT_ONLY_HEADER');
    expect(config).not.toMatch(/key:\s*'Content-Security-Policy'\s*[,}]/);
  });

  it('측정한 출처(jsdelivr 글꼴·스타일, R2 이미지)가 목록에 있다', () => {
    const policy = buildCspReportOnly();
    expect(policy).toContain(`style-src 'self' 'unsafe-inline' ${CSP_FONT_CDN}`);
    expect(policy).toContain(`font-src 'self' data: ${CSP_FONT_CDN}`);
    expect(policy).toContain(`img-src 'self' data: blob: ${CSP_R2_HOST}`);
    expect(policy).toContain(`connect-src 'self' ${CSP_R2_HOST}`);
  });

  it("object-src 를 막고 frame-ancestors 를 같은 출처로 둔다", () => {
    const policy = buildCspReportOnly();
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'self'");
  });
});
