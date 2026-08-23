import { describe, expect, it } from 'vitest';

import {
  escapeHTML,
  renderRichText,
  safeColor,
  safeEnum,
  safeFilename,
  safeNumber,
} from './export-security';

describe('standalone export security', () => {
  it('escapes executable HTML and attribute-breaking characters', () => {
    expect(escapeHTML(`<img src=x onerror="alert('xss')">`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;',
    );
  });

  it('preserves supported rich text while escaping source HTML', () => {
    const result = renderRichText('{b}safe{/b}<img src=x onerror=alert(1)>');
    expect(result).toContain('<b>safe</b>');
    expect(result).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(result).not.toContain('<img');
  });

  it('rejects CSS injection and clamps rich-text sizes', () => {
    expect(safeColor('red;animation:x')).toBeNull();
    expect(renderRichText('{color=red;animation:x}bad{/color}')).not.toContain('style=');
    expect(renderRichText('{size=9999}large{/size}')).toContain('font-size:72px');
  });

  it('restricts class tokens and numeric style values', () => {
    expect(safeEnum('left" onmouseover="alert(1)', ['left', 'center', 'right'], 'center')).toBe(
      'center',
    );
    expect(safeNumber('Infinity', 0, 60, 0.5)).toBe(0.5);
    expect(safeNumber(100, 0, 60, 0.5)).toBe(60);
  });

  it('creates portable download filenames', () => {
    expect(safeFilename('../bad:<title>.')).toBe('_bad__title_');
    expect(safeFilename('\u0000')).toBe('vn-lite-story');
  });
});
